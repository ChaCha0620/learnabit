import { Hono } from 'hono'
import { z } from 'zod'
import { getSeedQuestions } from '../src/data/courseExtras.js'
import { courses } from '../src/data/courses.js'
import { canPromote, canSuspend, PAGE_SIZE, postKinds } from '../src/utils/adminRules.js'
import { requireAdmin, requireUser } from './auth/sessions.js'
import { restorable } from './community.js'
import { Problem, read, readQuery } from './http.js'

/* 搜尋的字不分大小寫；頁碼看不懂就當成第一頁 */
const word = z.string().max(100, '搜尋的字太長').default('').transform((text) => text.trim().toLowerCase())
const page = z.coerce.number().int().min(1).max(1_000_000).catch(1)
const postQuery = z.object({ show: z.enum(['all', ...Object.keys(postKinds), 'deleted']).default('all'), q: word, who: z.string().max(80).default(''), page })
const memberQuery = z.object({ show: z.enum(['all', 'admin', 'suspended']).default('all'), q: word, sort: z.enum(['joined', 'seen']).default('joined'), page })
const memberBody = z.union([z.strictObject({ admin: z.boolean() }), z.strictObject({ suspended: z.boolean() })])

/* 一天從台灣時間的零點算起；since(6) 是「近 7 天」，含今天 */
const TODAY = `(now() at time zone 'Asia/Taipei')::date`
const since = (days) => `((${TODAY} - ${days})::timestamp at time zone 'Asia/Taipei')`

/* 誰加入了哪一門課；$1 是所有課程的編號。紀錄由前端送來，不是清單的不看，也只算真的有的課 */
const ENROLLED = `(
  select r.user_id, x.id from records r
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(r.data) = 'array' then r.data else '[]' end) as x(id)
  where r.key = 'learning.enrolledIds' and x.id = any($1))`
const courseIds = courses.map((c) => String(c.id))

/* 三種留言排在一起；問題刪掉之後，底下的回覆網站上也看不到，所以不算 */
const POSTS = `(
  select w.* from (
    select 'questions' as kind, id, course_id, lesson_no, null::integer as stars, null as question_id, user_id, text, created_at, deleted_at, deleted_by from questions
    union all
    select 'replies', id, course_id, null, null, question_id, user_id, text, created_at, deleted_at, deleted_by from replies
    union all
    select 'reviews', id, course_id, null, stars, null, user_id, text, created_at, deleted_at, deleted_by from reviews
  ) w where not exists (select 1 from questions q where q.id = w.question_id and q.deleted_at is not null))`

/* 每一種篩選；網址只能選這裡有的名稱，不會把外面來的字放進 SQL */
const POST_FILTERS = {
  all: 'p.deleted_at is null',
  ...Object.fromEntries(Object.keys(postKinds).map((kind) => [kind, `p.deleted_at is null and p.kind = '${kind}'`])),
  deleted: 'p.deleted_at is not null'
}
const MEMBER_FILTERS = { all: 'true', admin: `u.role = 'admin'`, suspended: 'u.suspended_at is not null' }
const countEach = (filters) => Object.entries(filters).map(([key, where]) => `count(*) filter (where ${where})::int as "${key}"`).join(', ')
/* 這一頁已經沒有東西時（例如剛刪掉最後一則），退回最後一頁 */
const clampPage = (total, asked) => Math.min(asked, Math.max(1, Math.ceil(total / PAGE_SIZE)))

/* 內建的示範問題不在資料庫裡，編號是 s<課程>-<第幾題> */
const seedText = (id) => getSeedQuestions(Number(id.match(/^s(\d+)-/)?.[1])).find((q) => q.id === id)?.text

const postView = (row) => ({
  id: row.id, kind: row.kind, courseId: row.course_id, lessonNo: row.lesson_no, stars: row.stars, text: row.text,
  about: row.question_id && (row.about ?? seedText(row.question_id) ?? null), // 回覆的是哪個問題
  author: { id: row.user_id, name: row.author }, createdAt: row.created_at, deletedAt: row.deleted_at,
  hidden: row.hidden // 作者（或提問的人）停權中，網站上先不顯示
})
const memberView = (row) => ({
  id: row.id, name: row.name, email: row.email, admin: row.role === 'admin', suspendedAt: row.suspended_at,
  createdAt: row.created_at, seenAt: row.seen_at, courses: row.courses, posts: row.posts
})

/**
 * 管理後台。每個請求都重新確認是不是管理員，前端顯不顯示入口不影響安全。
 * 刪除與復原留言沿用討論區的 API（community.js）。
 */
export function adminRoutes({ db }) {
  const app = new Hono()
  const { query } = db
  app.use(requireUser(db), requireAdmin)

  async function listPosts(me, { show = 'all', q = '', who = '', page: asked = 1 } = {}) {
    const titled = courses.filter((c) => c.title.toLowerCase().includes(q)).map((c) => c.id)
    const params = [me, q, titled, who]
    const from = `from ${POSTS} p join users u on u.id = p.user_id
      left join questions a on a.id = p.question_id left join users asker on asker.id = a.user_id
      where (p.deleted_at is null or (${restorable('p', '$1', 'true')}))
        and (position($2 in lower(p.text)) > 0 or position($2 in lower(u.name)) > 0 or p.course_id = any($3)) and ($4 = '' or p.user_id = $4)`
    const [counts] = await query(`select ${countEach(POST_FILTERS)} ${from}`, params)
    const at = clampPage(counts[show], asked)
    const rows = await query(
      `select p.*, u.name as author, a.text as about, (u.suspended_at is not null or asker.suspended_at is not null) as hidden
       ${from} and ${POST_FILTERS[show]} order by ${show === 'deleted' ? 'p.deleted_at' : 'p.created_at'} desc, p.id limit ${PAGE_SIZE} offset $5`,
      [...params, (at - 1) * PAGE_SIZE])
    return { counts, page: at, items: rows.map(postView) }
  }

  /* where 與 more 裡的參數從 $2 開始 */
  const findMembers = async (where, params, more = '') => (await query(
    `select u.id, u.name, u.email, u.role, u.suspended_at, u.created_at, u.seen_at,
       (select count(distinct e.id)::int from ${ENROLLED} e where e.user_id = u.id) as courses,
       (select count(*)::int from ${POSTS} p where p.user_id = u.id and p.deleted_at is null) as posts
     from users u where ${where} ${more}`, [courseIds, ...params])).map(memberView)

  async function oneMember(id) {
    const [member] = await findMembers('u.id = $2', [id])
    if (!member) throw new Problem(404, 'not_found', '找不到這位會員，可能已經刪除帳號了')
    return member
  }

  /** 總覽：只有統計，看不出是誰的紀錄 */
  app.get('/overview', async (c) => {
    const [[members], days, popular, [posts], latest] = await Promise.all([
      query(`select count(*)::int as total, count(*) filter (where seen_at >= ${since(6)})::int as online, count(*) filter (where seen_at >= ${since(0)})::int as today from users`),
      query(`select to_char(d, 'YYYY-MM-DD') as day, count(u.id)::int as joined
             from generate_series(${TODAY} - 13, ${TODAY}, interval '1 day') d
             left join users u on (u.created_at at time zone 'Asia/Taipei')::date = d::date group by d order by d`),
      query(`select e.id::int as id, count(distinct e.user_id)::int as members from ${ENROLLED} e group by e.id order by members desc, e.id::int limit 6`, [courseIds]),
      query(`select count(*)::int as total, count(*) filter (where p.created_at >= ${since(6)})::int as recent from ${POSTS} p where p.deleted_at is null`),
      listPosts(c.get('user').id)
    ])
    const joined = days.slice(-7).reduce((sum, d) => sum + d.joined, 0)
    return c.json({ members: { ...members, joined, days }, courses: popular, posts, latest: latest.items.slice(0, 4) })
  })

  app.get('/posts', async (c) => c.json(await listPosts(c.get('user').id, readQuery(c, postQuery))))

  app.get('/members', async (c) => {
    const { show, q, sort, page: asked } = readQuery(c, memberQuery)
    const named = (n) => `(position($${n} in lower(u.name)) > 0 or position($${n} in u.email) > 0)`
    const [counts] = await query(`select ${countEach(MEMBER_FILTERS)} from users u where ${named(1)}`, [q])
    const at = clampPage(counts[show], asked)
    const items = await findMembers(`${named(2)} and ${MEMBER_FILTERS[show]}`, [q, (at - 1) * PAGE_SIZE],
      `order by ${sort === 'seen' ? 'u.seen_at' : 'u.created_at'} desc, u.id limit ${PAGE_SIZE} offset $3`)
    return c.json({ counts, page: at, items })
  })

  app.get('/members/:id', async (c) => c.json({ member: await oneMember(c.req.param('id')) }))

  /** 設定或取消管理員、停權或解除。停權會立刻登出所有裝置，資料都留著，解除後恢復原狀 */
  app.patch('/members/:id', async (c) => {
    const id = c.req.param('id')
    const { admin, suspended } = await read(c, memberBody)
    if (id === c.get('user').id) throw new Problem(403, 'self', '不能改自己的權限，請另一位管理員幫忙')
    await db.tx(async (run) => {
      const [row] = await run('select role, suspended_at from users where id = $1 for update', [id])
      if (!row) throw new Problem(404, 'not_found', '找不到這位會員，可能已經刪除帳號了')
      const now = { admin: row.role === 'admin', suspendedAt: row.suspended_at }
      if (admin && !now.admin && !canPromote(now)) throw new Problem(409, 'suspended', '停權中的會員不能設為管理員，請先解除停權')
      if (suspended && !now.suspendedAt && !canSuspend(now)) throw new Problem(409, 'is_admin', '要先取消管理員，才能停權')
      if (admin !== undefined) return run('update users set role = $2 where id = $1', [id, admin ? 'admin' : 'user'])
      await run('update users set suspended_at = case when $2 then coalesce(suspended_at, now()) end where id = $1', [id, suspended])
      if (suspended) {
        await run('delete from sessions where user_id = $1', [id])
        await run('delete from password_resets where user_id = $1', [id])
      }
    })
    return c.json({ member: await oneMember(id) })
  })

  return app
}

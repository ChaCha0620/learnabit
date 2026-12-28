// @vitest-environment node
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { getSeedQuestions } from '../../src/data/courseExtras.js'
import { courses, getCourse } from '../../src/data/courses.js'
import { at, startApp } from './helpers.js'

let server
const sql = (text, params) => server.db.query(text, params)
beforeAll(async () => {
  server = await startApp()
  await server.device('10.8.0.1').get('/health')
})
afterAll(() => server.db.close())
/* 統計是全站的，所以每個測試都從沒有會員開始 */
beforeEach(async () => {
  await sql('delete from users')
  server.mails.length = 0
})

let net = 0
const password = 'correct horse'
/* 註冊一個人，加入 courses 這些課 */
async function join(name, { enrolled = [], admin = false } = {}) {
  const device = server.device(`10.6.${++net}.1`)
  const email = `m${net}@example.com`
  const { body: { user } } = await device.register(email, name, password)
  if (enrolled.length) await device.post('/sync', { user: user.id, since: 0, changes: [{ key: 'learning.enrolledIds', base: 0, at: at(), data: enrolled }] })
  if (admin) await sql(`update users set role = 'admin' where id = $1`, [user.id])
  return Object.assign(device, { id: user.id, email, name })
}
const ask = async (device, course, text) => (await device.post(`/community/courses/${course}/questions`, { text })).body.id
const reply = async (device, question, text) => (await device.post(`/community/questions/${question}/replies`, { text })).body.id
const list = async (device, query = '') => (await device.get(`/admin/posts${query}`)).body
const texts = async (device, query) => (await list(device, query)).items.map((p) => p.text)
const login = (email, secret = password) => server.device(`10.7.${++net}.1`).post('/auth/login', { email, password: secret })

describe('誰能用', () => {
  it('訪客要登入，會員不能用，管理員才可以', async () => {
    const [boss, ling, guest] = [await join('站長', { admin: true }), await join('小凌'), server.device('10.8.1.1')]
    for (const path of ['/admin/overview', '/admin/posts', '/admin/members', `/admin/members/${boss.id}`]) {
      expect((await guest.get(path)).status).toBe(401)
      expect((await ling.get(path)).body.error).toEqual({ code: 'not_admin', message: '只有管理員可以使用' })
      expect((await boss.get(path)).status).toBe(200)
    }
    expect((await guest.patch(`/admin/members/${ling.id}`, { admin: true })).status).toBe(401)
    expect((await ling.patch(`/admin/members/${ling.id}`, { admin: true })).status).toBe(403)
    expect((await ling.get('/auth/me')).body.user.admin).toBe(false)
  })

  it('前端知道自己是不是管理員；被取消之後，下一個請求就不能用了', async () => {
    const [boss, vice] = [await join('站長', { admin: true }), await join('副站長')]
    expect((await boss.patch(`/admin/members/${vice.id}`, { admin: true })).body.member).toMatchObject({ name: '副站長', admin: true })
    expect((await vice.get('/auth/me')).body.user.admin).toBe(true)
    expect((await vice.post('/sync', { user: vice.id, since: 0, changes: [] })).body.user.admin).toBe(true)
    expect((await login(vice.email)).body.user.admin).toBe(true)
    expect((await vice.get('/admin/members')).status).toBe(200)
    await boss.patch(`/admin/members/${vice.id}`, { admin: false })
    expect((await vice.get('/admin/members')).status).toBe(403)
    expect((await vice.get('/auth/me')).body.user.admin).toBe(false)
  })
})

describe('總覽', () => {
  it('會員、上線、留言與熱門課程', async () => {
    const boss = await join('站長', { admin: true, enrolled: [3] })
    const old = await join('老會員', { enrolled: [5, 3] })
    const ling = await join('小凌', { enrolled: [5] })
    const none = await join('只註冊')
    await sql(`update users set created_at = now() - interval '40 days', seen_at = now() - interval '20 days' where id = $1`, [old.id])
    await sql(`update users set created_at = now() - interval '9 days', seen_at = now() - interval '3 days' where id = $1`, [none.id])
    const first = await ask(ling, 5, '問題一')
    await sql(`update questions set created_at = now() - interval '8 days' where id = $1`, [first])
    await reply(ling, first, '自己回答')

    const { body } = await boss.get('/admin/overview')
    expect(body.members).toMatchObject({ total: 4, joined: 2, online: 3, today: 2 })
    expect(body.members.days).toHaveLength(14)
    expect(body.members.days.at(-1).joined).toBe(2)
    expect(body.members.days.reduce((sum, d) => sum + d.joined, 0)).toBe(3)
    expect(body.courses).toEqual([{ id: 3, members: 2 }, { id: 5, members: 2 }])
    expect(body.posts).toEqual({ total: 2, recent: 1 })
    expect(body.latest.map((p) => p.text)).toEqual(['自己回答', '問題一'])
    expect(JSON.stringify(body)).not.toContain('@example.com')
  })

  it('還沒有人用的時候也看得到；亂填的紀錄不會讓統計壞掉', async () => {
    const boss = await join('站長', { admin: true })
    expect((await boss.get('/admin/overview')).body).toMatchObject({ members: { total: 1 }, courses: [], posts: { total: 0, recent: 0 }, latest: [] })
    await join('重複的課', { enrolled: [5, 5, '5', 9999, 'x', null] })
    for (const data of ['"文字"', '{"5": true}', 'null', '12']) {
      const odd = await join('不是清單')
      await sql(`insert into records (user_id, key, data, size, rev, edited_at) values ($1, 'learning.enrolledIds', $2::jsonb, 1, 1, now())`, [odd.id, data])
    }
    expect((await boss.get('/admin/overview')).body.courses).toEqual([{ id: 5, members: 1 }])
    expect((await boss.get('/admin/members?q=重複')).body.items[0].courses).toBe(1)
    expect((await boss.get('/admin/members?q=不是清單')).body.items.map((m) => m.courses)).toEqual([0, 0, 0, 0])
  })
})

describe('留言', () => {
  it('所有課程排在一起，看得到回覆的是哪個問題', async () => {
    const [boss, ling, tian] = [await join('站長', { admin: true }), await join('小凌', { enrolled: [5, 3] }), await join('小天', { enrolled: [5] })]
    const id = await ask(ling, 3, '別門課的問題')
    const early = await reply(tian, id, '這樣做就好')
    const [seed] = getSeedQuestions(5)
    const late = await reply(tian, seed.id, '我也遇過')
    await sql(`insert into reviews (id, course_id, user_id, stars, text, created_at) values ('v1', 5, $1, 4, '很清楚', now() + interval '1 minute')`, [ling.id])
    await sql(`update questions set created_at = now() - interval '3 minutes' where id = $1`, [id])
    await sql(`update replies set created_at = now() - interval '2 minutes' where id = $1`, [early])
    await sql(`update replies set created_at = now() - interval '1 minute' where id = $1`, [late])

    const { counts, items, page } = await list(boss)
    expect({ counts, page }).toEqual({ counts: { all: 4, questions: 1, replies: 2, reviews: 1, deleted: 0 }, page: 1 })
    expect(items.map((p) => [p.kind, p.courseId, p.author.name, p.text, p.about])).toEqual([
      ['reviews', 5, '小凌', '很清楚', null], ['replies', 5, '小天', '我也遇過', seed.text],
      ['replies', 3, '小天', '這樣做就好', '別門課的問題'], ['questions', 3, '小凌', '別門課的問題', null]
    ])
    expect(items[0]).toMatchObject({ stars: 4, hidden: false, deletedAt: null })
    expect(JSON.stringify(items)).not.toContain('@example.com')
  })

  it('可以依種類、作者找，也能搜尋內容、作者與課名', async () => {
    const [boss, ling, tian] = [await join('站長', { admin: true }), await join('小凌', { enrolled: [5, 3] }), await join('小天', { enrolled: [5] })]
    await ask(ling, 5, 'useMemo 什麼時候用')
    const id = await ask(ling, 3, '作業交不出去')
    await reply(tian, id, '重新整理看看')
    expect(await texts(boss, '?show=replies')).toEqual(['重新整理看看'])
    expect(await texts(boss, '?q=USEMEMO')).toEqual(['useMemo 什麼時候用'])
    expect(await texts(boss, `?q=${encodeURIComponent('小天')}`)).toEqual(['重新整理看看'])
    expect(await texts(boss, `?q=${encodeURIComponent(getCourse(5).title)}`)).toEqual(['useMemo 什麼時候用'])
    const mine = await list(boss, `?who=${ling.id}&show=questions`)
    expect(mine.items).toHaveLength(2)
    /* 分頁上的數字，就是按下去會看到幾則 */
    expect(mine.counts).toEqual({ all: 2, questions: 2, replies: 0, reviews: 0, deleted: 0 })
    expect(await texts(boss, '?q=%25')).toEqual([])
    expect((await boss.get('/admin/posts?show=nope')).status).toBe(400)
    expect((await boss.get(`/admin/posts?q=${'字'.repeat(101)}`)).body.error.message).toBe('搜尋的字太長')
    expect((await boss.get('/admin/posts?q=%00&page=abc')).status).toBe(200)
  })

  it('一頁二十則；刪到這一頁沒有了，就退回最後一頁', async () => {
    const [boss, ling] = [await join('站長', { admin: true }), await join('小凌', { enrolled: [5] })]
    for (let i = 1; i <= 21; i++) await sql(`insert into questions (id, course_id, user_id, text, created_at) values ($1, 5, $2, $1, now() - make_interval(mins => $3))`, [`q${i}`, ling.id, i])
    expect((await list(boss)).items.map((p) => p.id)).toEqual(Array.from({ length: 20 }, (_, i) => `q${i + 1}`))
    expect(await list(boss, '?page=2')).toMatchObject({ page: 2, counts: { all: 21 }, items: [{ id: 'q21' }] })
    await boss.del('/community/questions/q21')
    const back = await list(boss, '?page=2')
    expect(back.page).toBe(1)
    expect(back.items).toHaveLength(20)
  })

  it('刪掉的一小時內找得回來；作者自己刪的不列出來', async () => {
    const [boss, vice, ling] = [await join('站長', { admin: true }), await join('副站長', { admin: true }), await join('小凌', { enrolled: [5] })]
    const bad = await ask(ling, 5, '廣告')
    const under = await reply(ling, bad, '廣告底下的回覆')
    const own = await ask(ling, 5, '自己刪的')
    await ling.del(`/community/questions/${own}`)
    await boss.del(`/community/questions/${bad}`)
    /* 問題刪掉，底下的回覆網站上也看不到，所以不列；換一位管理員也能復原 */
    expect(await list(vice)).toMatchObject({ counts: { all: 0, deleted: 1 }, items: [] })
    expect((await list(vice, '?show=deleted')).items).toMatchObject([{ id: bad, text: '廣告', deletedAt: expect.any(String) }])
    expect((await vice.post(`/community/questions/${own}/restore`)).status).toBe(404)
    expect((await vice.post(`/community/questions/${bad}/restore`)).status).toBe(200)
    expect((await list(vice)).items.map((p) => p.id).sort()).toEqual([bad, under].sort())
    /* 管理員刪自己寫的，自己看得到也復原得了 */
    const mine = await reply(boss, bad, '站長說明')
    await boss.del(`/community/replies/${mine}`)
    expect(await texts(boss, '?show=deleted')).toEqual(['站長說明'])
    expect(await texts(vice, '?show=deleted')).toEqual([])
    await sql(`update replies set deleted_at = now() - interval '61 minutes' where id = $1`, [mine])
    expect(await texts(boss, '?show=deleted')).toEqual([])
  })
})

describe('會員', () => {
  it('依暱稱或 Email 找，看得到加入幾門課、幾則留言', async () => {
    const [boss, ling] = [await join('站長', { admin: true }), await join('小凌', { enrolled: [5, 3] })]
    const id = await ask(ling, 5, '問題')
    await reply(ling, id, '回覆')
    const gone = await ask(ling, 5, '刪掉的')
    await ling.del(`/community/questions/${gone}`)
    const { body } = await boss.get(`/admin/members?q=${ling.email.toUpperCase()}`)
    expect(body).toEqual({
      counts: { all: 1, admin: 0, suspended: 0 }, page: 1,
      items: [{ id: ling.id, name: '小凌', email: ling.email, admin: false, suspendedAt: null, createdAt: expect.any(String), seenAt: expect.any(String), courses: 2, posts: 2 }]
    })
    expect((await boss.get(`/admin/members?q=${encodeURIComponent('凌')}`)).body.items).toHaveLength(1)
    expect((await boss.get(`/admin/members/${ling.id}`)).body.member).toEqual(body.items[0])
    expect((await boss.get('/admin/members/nobody')).status).toBe(404)
    expect(JSON.stringify((await boss.get('/admin/members')).body)).not.toContain('scrypt')
  })

  it('可以只看管理員，也能照加入或上線時間排', async () => {
    const [boss, early, late] = [await join('站長', { admin: true }), await join('早加入'), await join('晚加入')]
    await sql(`update users set created_at = now() - interval '3 days', seen_at = now() + interval '1 minute' where id = $1`, [early.id])
    await sql(`update users set created_at = now() - interval '5 days' where id = $1`, [boss.id])
    const names = async (query) => (await boss.get(`/admin/members${query}`)).body.items.map((m) => m.name)
    expect(await names('')).toEqual([late.name, early.name, boss.name])
    expect((await names('?sort=seen'))[0]).toBe(early.name)
    expect(await names('?show=admin')).toEqual(['站長'])
  })

  it('最近上線：一小時記一次，登出之後還在', async () => {
    const [boss, ling] = [await join('站長', { admin: true }), await join('小凌')]
    const seen = async () => Date.parse((await boss.get(`/admin/members/${ling.id}`)).body.member.seenAt)
    const back = (interval) => sql(`update users set seen_at = now() - interval '${interval}' where id = $1`, [ling.id])
    await back('50 minutes')
    await ling.get('/auth/me')
    expect(Date.now() - await seen()).toBeGreaterThan(40 * 60_000)
    await back('2 days')
    await ling.get('/auth/me')
    expect(Date.now() - await seen()).toBeLessThan(60_000)
    await ling.post('/auth/logout')
    expect(Date.now() - await seen()).toBeLessThan(60_000)
    await back('2 days')
    await login(ling.email)
    expect(Date.now() - await seen()).toBeLessThan(60_000)
  })

  it('不能改自己；管理員要先取消才能停權；停權的人不能當管理員', async () => {
    const [boss, vice, ling] = [await join('站長', { admin: true }), await join('副站長', { admin: true }), await join('小凌')]
    const change = async (id, body) => { const { status, body: { error, member } } = await boss.patch(`/admin/members/${id}`, body); return error ? [status, error.code] : member }
    expect(await change(boss.id, { admin: false })).toEqual([403, 'self'])
    expect(await change(boss.id, { suspended: true })).toEqual([403, 'self'])
    expect(await change(vice.id, { suspended: true })).toEqual([409, 'is_admin'])
    await change(ling.id, { suspended: true })
    expect(await change(ling.id, { admin: true })).toEqual([409, 'suspended'])
    expect(await change('nobody', { admin: true })).toEqual([404, 'not_found'])
    for (const body of [{}, { role: 'admin' }, { admin: 'yes' }, { admin: true, suspended: true }]) expect((await change(vice.id, body))[0]).toBe(400)
    expect(await change(vice.id, { admin: false })).toMatchObject({ admin: false })
    expect(await change(vice.id, { suspended: true })).toMatchObject({ suspendedAt: expect.any(String) })
    expect((await boss.get('/admin/members?show=suspended')).body).toMatchObject({ counts: { all: 3, admin: 1, suspended: 2 } })
  })
})

describe('停權', () => {
  it('馬上登出，也不能再登入或重設密碼；密碼不對時不會說被停權', async () => {
    const [boss, ling] = [await join('站長', { admin: true }), await join('小凌')]
    await ling.post('/auth/forgot', { email: ling.email })
    await server.settle()
    const token = server.mails.at(-1).link.split('token=')[1]
    await boss.patch(`/admin/members/${ling.id}`, { suspended: true })

    expect((await ling.get('/auth/me')).body.user).toBeNull()
    expect((await login(ling.email)).body.error).toMatchObject({ code: 'suspended', message: expect.stringContaining('停權') })
    expect((await login(ling.email, 'wrong password')).body.error.code).toBe('bad_login')
    expect((await ling.post('/auth/reset', { token, password: 'another horse' })).body.error.code).toBe('bad_token')
    expect((await ling.post('/auth/forgot', { email: ling.email })).status).toBe(200)
    await server.settle()
    expect(server.mails).toHaveLength(1)
    expect((await ling.register(ling.email)).status).toBe(409)

    /* 就算還留著登入的代碼也沒有用 */
    await boss.patch(`/admin/members/${ling.id}`, { suspended: false })
    const phone = server.device('10.8.2.1')
    await phone.post('/auth/login', { email: ling.email, password })
    await sql('update users set suspended_at = now() where id = $1', [ling.id])
    expect((await phone.post('/sync', { user: ling.id, since: 0, changes: [] })).status).toBe(401)
  })

  it('寫過的先藏起來，別人回他的也是；解除之後全部恢復，紀錄都還在', async () => {
    const [boss, ling, tian] = [await join('站長', { admin: true }), await join('小凌', { enrolled: [5, 3] }), await join('小天', { enrolled: [5] })]
    const spam = await ask(ling, 5, '加我好友')
    await reply(tian, spam, '這是廣告嗎')
    const good = await ask(tian, 5, '正常的問題')
    await reply(ling, good, '也加我好友')
    await sql(`insert into reviews (id, course_id, user_id, stars, text) values ('v1', 5, $1, 5, '加我好友')`, [ling.id])
    const seen = async () => { const { body } = await tian.get('/community/courses/5'); return [...body.questions, ...body.replies, ...body.reviews].map((p) => p.text).sort() }
    const before = await seen()
    expect(before).toHaveLength(5)

    await boss.patch(`/admin/members/${ling.id}`, { suspended: true })
    expect(await seen()).toEqual(['正常的問題'])
    expect((await tian.post(`/community/questions/${spam}/replies`, { text: '還在嗎' })).status).toBe(404)
    expect((await tian.put(`/community/questions/${spam}/vote`, { on: true })).status).toBe(404)
    /* 後台還是看得到，並標出網站上沒有顯示 */
    const { items } = await list(boss)
    expect(items.filter((p) => !p.hidden).map((p) => p.text)).toEqual(['正常的問題'])
    expect(items).toHaveLength(5)

    await boss.patch(`/admin/members/${ling.id}`, { suspended: false })
    expect(await seen()).toEqual(before)
    expect((await login(ling.email)).status).toBe(200)
    expect((await boss.get(`/admin/members/${ling.id}`)).body.member).toMatchObject({ suspendedAt: null, courses: 2 })
  })
})

it('熱門課程只列前六名', async () => {
  const boss = await join('站長', { admin: true })
  await join('全部都買', { enrolled: courses.map((c) => c.id) })
  await join('只買一門', { enrolled: [courses.at(-1).id] })
  const { body } = await boss.get('/admin/overview')
  expect(body.courses).toHaveLength(6)
  expect(body.courses[0]).toEqual({ id: courses.at(-1).id, members: 2 })
})

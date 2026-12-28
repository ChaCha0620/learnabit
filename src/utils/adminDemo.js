import { people, posts as notes } from '../data/adminDemo.js'
import { getSeedQuestions } from '../data/courseExtras.js'
import { courses } from '../data/courses.js'
import { PAGE_SIZE, postKinds, UNDO_MINUTES } from './adminRules.js'

const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
/* 台灣時間的日期 */
const dayOf = (time) => new Date(time + 8 * HOUR).toISOString().slice(0, 10)
const newest = (key) => (a, b) => b[key].localeCompare(a[key]) || (a.id < b.id ? -1 : 1)

/**
 * 示範後台的資料來源：方法和回傳的樣子都與真的後端（server/admin.js）相同，tests/server/adminDemo.test.js 會逐項比對。
 * 改動只留在記憶體裡，重新整理就恢復原狀。
 */
export function createAdminDemo(start = Date.now()) {
  const before = (ms) => new Date(start - ms).toISOString()
  const me = people[0][0]
  const users = people.map(([id, name, joined, seen, enrolled, more = {}]) => ({
    id, name, email: `${id}@example.com`, admin: Boolean(more.admin), suspendedAt: more.suspended ? before(more.suspended * DAY) : null,
    createdAt: before(joined * DAY), seenAt: before(seen * HOUR), enrolled
  }))
  const posts = notes.map(({ id, kind, by, to = null, course, lesson = null, stars = null, hours, deleted, text }) => ({
    id, kind, by, to, courseId: course, lessonNo: lesson, stars, text, createdAt: before(hours * HOUR), deletedAt: deleted ? before(deleted * MINUTE) : null
  }))

  const userOf = (id) => users.find((u) => u.id === id)
  const postOf = (id) => posts.find((p) => p.id === id)
  const asked = (p) => (p.to ? postOf(p.to) : null)
  /* 問題刪掉之後，底下的回覆也看不到；刪掉的只留一小時 */
  const standing = () => posts.filter((p) => !asked(p)?.deletedAt && (!p.deletedAt || Date.now() - Date.parse(p.deletedAt) < UNDO_MINUTES * MINUTE))

  const postView = (p) => ({
    id: p.id, kind: p.kind, courseId: p.courseId, lessonNo: p.lessonNo, stars: p.stars, text: p.text,
    about: p.to && (asked(p)?.text ?? getSeedQuestions(p.courseId).find((q) => q.id === p.to).text),
    author: { id: p.by, name: userOf(p.by).name }, createdAt: p.createdAt, deletedAt: p.deletedAt,
    hidden: Boolean(userOf(p.by).suspendedAt || (asked(p) && userOf(asked(p).by).suspendedAt))
  })
  const memberView = ({ enrolled, ...user }) => ({ ...user, courses: enrolled.length, posts: standing().filter((p) => p.by === user.id && !p.deletedAt).length })

  /* 每一種分類各有幾筆，以及選到的那一種排好之後的這一頁 */
  function pick(found, filters, { show, page, order, view }) {
    const counts = Object.fromEntries(Object.entries(filters).map(([key, test]) => [key, found.filter(test).length]))
    const at = Math.min(Math.max(1, Number(page) || 1), Math.max(1, Math.ceil(counts[show] / PAGE_SIZE)))
    return { counts, page: at, items: found.filter(filters[show]).sort(newest(order)).slice((at - 1) * PAGE_SIZE, at * PAGE_SIZE).map(view) }
  }
  const has = (word) => (text) => text.toLowerCase().includes(word.trim().toLowerCase())

  const source = {
    me,
    async overview() {
      const now = Date.now()
      const days = Array.from({ length: 14 }, (_, i) => dayOf(now - (13 - i) * DAY)).map((day) => ({ day, joined: users.filter((u) => dayOf(Date.parse(u.createdAt)) === day).length }))
      const week = days[7].day
      const since = (day, key) => (item) => dayOf(Date.parse(item[key])) >= day
      const shown = standing().filter((p) => !p.deletedAt)
      const popular = courses.map(({ id }) => ({ id, members: users.filter((u) => u.enrolled.includes(id)).length }))
      return {
        members: {
          total: users.length, online: users.filter(since(week, 'seenAt')).length, today: users.filter(since(days[13].day, 'seenAt')).length,
          joined: days.slice(7).reduce((sum, d) => sum + d.joined, 0), days
        },
        courses: popular.filter((c) => c.members).sort((a, b) => b.members - a.members || a.id - b.id).slice(0, 6),
        posts: { total: shown.length, recent: shown.filter(since(week, 'createdAt')).length },
        latest: shown.sort(newest('createdAt')).slice(0, 4).map(postView)
      }
    },
    async posts({ show = 'all', q = '', who = '', page } = {}) {
      const filters = {
        all: (p) => !p.deletedAt,
        ...Object.fromEntries(Object.keys(postKinds).map((kind) => [kind, (p) => !p.deletedAt && p.kind === kind])),
        deleted: (p) => Boolean(p.deletedAt)
      }
      const found = standing().filter((p) => (!who || p.by === who) && [p.text, userOf(p.by).name, courses.find((c) => c.id === p.courseId).title].some(has(q)))
      return pick(found, filters, { show, page, order: show === 'deleted' ? 'deletedAt' : 'createdAt', view: postView })
    },
    async members({ show = 'all', q = '', sort = 'joined', page } = {}) {
      const filters = { all: () => true, admin: (u) => u.admin, suspended: (u) => Boolean(u.suspendedAt) }
      const found = users.filter((u) => [u.name, u.email].some(has(q)))
      return pick(found, filters, { show, page, order: sort === 'seen' ? 'seenAt' : 'createdAt', view: memberView })
    },
    async member(id) {
      const user = userOf(id)
      if (!user) throw new Error('找不到這位會員，可能已經刪除帳號了')
      return memberView(user)
    },
    async change(id, { admin, suspended }) {
      const user = userOf(id)
      if (admin !== undefined) user.admin = admin
      else user.suspendedAt = suspended ? new Date().toISOString() : null
      return memberView(user)
    },
    async remove({ id }) {
      postOf(id).deletedAt = new Date().toISOString()
      return () => source.restore({ id })
    },
    async restore({ id }) {
      postOf(id).deletedAt = null
    }
  }
  return source
}

/** 同一次造訪共用一份，在後台各頁之間走動時，改過的還在 */
let shared
export const adminDemo = () => (shared ??= createAdminDemo())

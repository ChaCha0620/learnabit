// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { hashPassword } from '../../server/auth/password.js'
import { people, posts } from '../../src/data/adminDemo.js'
import { getSeedQuestions } from '../../src/data/courseExtras.js'
import { getCourse } from '../../src/data/courses.js'
import { getLessons } from '../../src/data/curriculum.js'
import { createAdminDemo } from '../../src/utils/adminDemo.js'
import { startApp } from './helpers.js'

/* 示範後台的資料來源是另外寫的。把同一份資料放進真的資料庫，問兩邊一樣的問題，答案要一樣 */
let server
let boss
let demo
beforeAll(async () => {
  server = await startApp()
  boss = server.device('10.9.0.1')
  await boss.get('/health')
  const start = Date.now()
  demo = createAdminDemo(start)
  const before = (hours) => new Date(start - hours * 3_600_000).toISOString()
  const add = (table, row) => server.db.query(`insert into ${table} (${Object.keys(row)}) values (${Object.keys(row).map((_, i) => `$${i + 1}`)})`, Object.values(row))
  const password = await hashPassword('correct horse')
  for (const [id, name, , , enrolled] of people) {
    const { email, admin, createdAt, seenAt, suspendedAt } = await demo.member(id)
    await add('users', { id, email, name, password, role: admin ? 'admin' : 'user', created_at: createdAt, seen_at: seenAt, suspended_at: suspendedAt })
    if (enrolled.length) await add('records', { user_id: id, key: 'learning.enrolledIds', data: JSON.stringify(enrolled), size: 1, rev: 1, edited_at: createdAt })
  }
  for (const p of posts) {
    await add(p.kind, {
      id: p.id, course_id: p.course, user_id: p.by, text: p.text, created_at: before(p.hours),
      deleted_at: p.deleted ? before(p.deleted / 60) : null, deleted_by: p.deleted ? 'fu' : null,
      ...{ questions: { lesson_no: p.lesson ?? null }, replies: { question_id: p.to }, reviews: { stars: p.stars } }[p.kind]
    })
  }
  await boss.post('/auth/login', { email: 'you@example.com', password: 'correct horse' })
}, 20_000)
afterAll(() => server.db.close())

/* 兩邊動作的時刻差幾毫秒，只比有沒有 */
const loose = (value) => JSON.parse(JSON.stringify(value, (key, v) => (['deletedAt', 'suspendedAt', 'seenAt'].includes(key) ? Boolean(v) : v)))
async function same(name, query = {}) {
  const { status, body } = await boss.get(`/admin/${name}?${new URLSearchParams(query)}`)
  expect(status).toBe(200)
  expect({ query, ...loose(await demo[name](query)) }).toEqual({ query, ...loose(body) })
  return body
}
async function compareAll() {
  await same('overview')
  for (const show of ['all', 'questions', 'replies', 'reviews', 'deleted']) await same('posts', { show })
  for (const query of [{ page: 2 }, { page: 99 }, { page: 'x' }, { q: 'FIGMA' }, { q: ' 日領 ' }, { q: 'ruby', show: 'replies' }, { q: '沒有這種字' }, { who: 'easymoney' }, { who: 'ruby', q: 'ref' }]) await same('posts', query)
  for (const show of ['all', 'admin', 'suspended']) await same('members', { show })
  for (const query of [{ page: 2 }, { page: 3 }, { sort: 'seen' }, { sort: 'seen', page: 2 }, { q: '小' }, { q: 'MO' }, { q: 'example.com', show: 'admin' }]) await same('members', query)
}

it('一開始看到的，和真的後台一模一樣', async () => {
  await compareAll()
  expect(await same('members')).toMatchObject({ counts: { all: people.length } })
})

it('刪除、復原、停權、設為管理員之後也一樣', async () => {
  const change = async (id, patch) => {
    const { status, body } = await boss.patch(`/admin/members/${id}`, patch)
    expect(status).toBe(200)
    expect(loose(await demo.change(id, patch))).toEqual(loose(body.member))
  }
  const restore = async (id) => expect((await boss.post(`/community/questions/${id}/restore`)).status).toBe(200)

  const undo = await demo.remove({ id: 'q1' })
  expect((await boss.del('/community/questions/q1')).status).toBe(200)
  await compareAll()
  await undo()
  await restore('q1')
  await change('easymoney', { suspended: true })
  await change('ruby', { admin: true })
  await compareAll()
  await demo.restore({ id: 'q4' })
  await restore('q4')
  await change('easymoney', { suspended: false })
  await change('ruby', { admin: false })
  await compareAll()
})

describe('編出來的資料前後說得通', () => {
  const about = Object.fromEntries(people.map(([id, , days, seen, enrolled]) => [id, { joined: days * 24, seen, enrolled }]))
  const question = (p) => posts.find((q) => q.id === p.to)

  it('代號不重複，加入的課都存在', () => {
    for (const list of [people.map(([id]) => id), people.map(([, name]) => name), posts.map((p) => p.id)]) expect(new Set(list).size).toBe(list.length)
    expect(people.flatMap(([, , , , enrolled]) => enrolled).filter((id) => !getCourse(id))).toEqual([])
  })

  it('加入之後才留言，留言的時候在線上', () => {
    expect(posts.filter((p) => p.hours >= about[p.by].joined || about[p.by].seen > p.hours + 1)).toEqual([])
    expect(people.filter(([, , days, seen]) => seen > days * 24)).toEqual([])
  })

  it('有這門課才能提問與評價，章節也存在；回覆在問題之後', () => {
    expect(posts.filter((p) => p.kind !== 'replies' && !about[p.by].enrolled.includes(p.course))).toEqual([])
    expect(posts.filter((p) => p.lesson && !getLessons(p.course).some((l) => l.no === p.lesson))).toEqual([])
    expect(posts.filter((p) => p.kind === 'replies' && !question(p) && !getSeedQuestions(p.course).some((q) => q.id === p.to))).toEqual([])
    expect(posts.filter((p) => question(p) && (question(p).course !== p.course || question(p).hours <= p.hours))).toEqual([])
  })
})

// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readConfig } from '../../server/config.js'
import { openLocal } from '../../server/db/local.js'
import { migrate } from '../../server/db/migrate.js'
import { migrations } from '../../server/db/schema.js'
import { featuresOf } from '../../server/features.js'
import { createServer } from '../../server/index.js'

const DATABASE_URL = 'postgres://user:pass@db.example.com/xyd'
const mail = { SMTP_USER: 'me@example.com', SMTP_PASS: 'app-password' }

describe('依環境變數決定開哪些功能', () => {
  it('什麼都沒設定就是只用瀏覽器的版本；沒有資料庫時，其他設定也不會單獨生效', () => {
    const off = { accounts: false, mail: false, ai: false }
    expect(featuresOf({})).toEqual(off)
    expect(featuresOf({ ...mail, SITE_URL: 'https://example.com', GEMINI_API_KEY: 'key' })).toEqual(off)
  })

  it('有資料庫就有帳號；寄信要知道網站的網址，AI 要有金鑰', () => {
    expect(featuresOf({ DATABASE_URL })).toEqual({ accounts: true, mail: false, ai: false })
    expect(featuresOf({ DATABASE_URL, ...mail })).toMatchObject({ mail: false })
    expect(featuresOf({ DATABASE_URL, ...mail, VERCEL: '1' })).toMatchObject({ mail: true })
    expect(featuresOf({ DATABASE_URL, GEMINI_API_KEY: 'key' })).toMatchObject({ ai: true })
  })

  it('Gmail 的應用程式密碼整段複製貼上也能用；別家的密碼不動', () => {
    const read = (more) => readConfig({ DATABASE_URL, VERCEL: '1', SMTP_USER: ' me@example.com\n', SMTP_PASS: 'abcd efgh\u00a0ijkl mnop ', ...more }).mail
    expect(read()).toMatchObject({ host: 'smtp.gmail.com', port: 465, user: 'me@example.com', pass: 'abcdefghijklmnop', from: '學易點 <me@example.com>' })
    expect(read({ SMTP_HOST: 'smtp.example.com', SMTP_PASS: 'two words' })).toMatchObject({ host: 'smtp.example.com', pass: 'two words' })
  })

  it('AI 預設用三個免費的模型，也可以自己指定；金鑰前後貼到的空白不算', () => {
    const read = (more) => readConfig({ DATABASE_URL, GEMINI_API_KEY: ' key\n', ...more }).ai
    expect(read()).toMatchObject({ apiKey: 'key', models: ['gemini-helium', 'gemini-3.5-flash-lite', 'gemini-3.6-flash'] })
    expect(read({ AI_MODEL: 'gemini-4-hydrogen, gemma-4-31b-it,' }).models).toEqual(['gemini-4-hydrogen', 'gemma-4-31b-it'])
  })

  it('信裡的網址：正式版用正式網域，預覽版用自己的網址，自己填的優先', () => {
    const vercel = { VERCEL: '1', VERCEL_URL: 'xyd-git-dev.vercel.app', VERCEL_PROJECT_PRODUCTION_URL: 'xyd.vercel.app' }
    expect(readConfig({ ...vercel, VERCEL_ENV: 'production' }).siteUrl).toBe('https://xyd.vercel.app')
    expect(readConfig({ ...vercel, VERCEL_ENV: 'preview' }).siteUrl).toBe('https://xyd-git-dev.vercel.app')
    expect(readConfig({ ...vercel, SITE_URL: 'https://example.com/' }).siteUrl).toBe('https://example.com')
  })
})

it('先部署、還沒接資料庫時，後端不會當掉，會說少了什麼', async () => {
  const app = createServer({})
  const health = await app.request('/api/health')
  expect(health.status).toBe(503)
  expect(await health.json()).toEqual({ database: false, accounts: false, mail: false, ai: false })
  const login = await app.request('/api/auth/login', { method: 'POST', body: '{}' })
  expect(login.status).toBe(503)
  expect((await login.json()).error).toEqual({ code: 'no_database', message: '後端還沒有設定資料庫' })
})

it('已經在用的資料庫更新到新版，原本的資料都在', async () => {
  const db = await openLocal()
  await migrate(db, migrations.slice(0, 1))
  await db.query(`insert into users (id, email, name, password) values ('u1', 'ling@example.com', '小凌', 'x')`)
  await db.query(`insert into users (id, email, name, password, created_at) values ('u2', 'gone@example.com', '小天', 'x', '2026-01-02')`)
  await db.query(`insert into sessions (token_hash, user_id, seen_at, expires_at) values ('a', 'u1', '2026-03-04', now()), ('b', 'u1', '2026-05-06', now())`)
  await db.query(`insert into questions (id, course_id, user_id, text) values ('q1', 1, 'u1', '舊的問題')`)
  await migrate(db)
  await migrate(db)
  /* 最近上線：有登入紀錄的照紀錄，沒有的先當成註冊那天 */
  expect(await db.query(`select id, suspended_at, to_char(seen_at, 'YYYY-MM-DD') as seen from users order by id`)).toEqual([{ id: 'u1', suspended_at: null, seen: '2026-05-06' }, { id: 'u2', suspended_at: null, seen: '2026-01-02' }])
  expect(await db.query('select text, deleted_by from questions')).toEqual([{ text: '舊的問題', deleted_by: null }])
  expect(await db.query('select version from schema_version')).toEqual([{ version: migrations.length }])
  await db.close()
}, 20_000) // 電腦忙的時候，光是啟動資料庫就要好幾秒

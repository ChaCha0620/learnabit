/**
 * README 的六張畫面：打開網站，把每一頁的重點裁下來，都是 3:2。
 * 測驗結果與 AI 說明用訪客的身分拍，其他用示範帳號。
 * AI 說明要拍真的 AI 寫的內容，所以網址要是有後端與 AI 的網站；沒有就跳過那一張。
 *
 *   node tools/share/screens.mjs [網址]      （需要 Playwright 與 ffmpeg）
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] ?? 'https://learn-a-bit.vercel.app/'
const out = process.argv[3] ?? fileURLToPath(new URL('../../docs/images', import.meta.url))
const browser = await chromium.launch()

/** 開一個新的瀏覽器分頁；snap 把畫面裁成 3:2 存起來 */
async function visit({ width = 1200, demo = true }, go) {
  const context = await browser.newContext({ viewport: { width, height: 1000 }, deviceScaleFactor: 2, locale: 'zh-TW', timezoneId: 'Asia/Taipei' })
  await context.clock.install({ time: new Date('2027-01-05T12:30:00+08:00') })
  if (demo) await context.addInitScript(() => { localStorage['xueyidian:auth'] ??= JSON.stringify({ userId: 'demo', accounts: [], demoName: '小凌' }) })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const open = async (path) => { await page.goto(`${url}#${path}`); await page.waitForTimeout(1800) }
  const scroll = async (top) => { await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), top); await page.waitForTimeout(900) }
  const snap = async (name, x, y, width) => {
    await page.mouse.move(0, 0)
    await page.waitForTimeout(400)
    const input = await page.screenshot({ clip: { x, y, width, height: Math.round(width / 1.5) } })
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-vf', 'scale=1600:-2:flags=lanczos', '-quality', '82', `${out}/${name}.webp`], { input })
  }
  await go({ page, open, scroll, snap })
  await context.close()
}

/* 一位想轉職的設計師 */
const answers = ['設計創意', '1 ~ 3 年', '正在考慮轉換跑道', ['視覺美感', '問題解決', '創意發想'], '設計與創作', '稍微同意', '非常同意', '做一個個人作品集網站']

await Promise.all([
  visit({ demo: false }, async ({ page, open, snap }) => {
    await open('/?quiz=1')
    const quiz = page.getByRole('dialog').first(), footer = quiz.locator('footer')
    for (const [i, answer] of answers.entries()) {
      for (const label of [answer].flat()) await quiz.locator('[role=radio],[role=checkbox]').filter({ hasText: label }).first().click()
      await page.waitForTimeout(700)
      /* 單選會自己跳下一題，複選和最後一題要按按鈕 */
      if ((await quiz.locator('header').innerText()).includes(`第 ${i + 1} /`)) { await footer.locator('button').last().click(); await page.waitForTimeout(700) }
    }
    await page.waitForTimeout(1500)
    const withAi = /請 AI/.test(await footer.innerText())
    await quiz.getByRole('button', { name: /其他 4 個方向/ }).click()
    await page.waitForTimeout(900)
    await snap('quiz', 10, 108, 1180)

    if (!withAi) return console.log('這個網址沒有 AI，跳過 ai.webp')
    await footer.getByRole('button', { name: /探索此方向/ }).click()
    await quiz.getByText(/由 AI 撰寫/).first().waitFor({ timeout: 45_000 })
    await quiz.getByText('性向深度分析').evaluate((title) => title.scrollIntoView({ block: 'center', behavior: 'instant' }))
    await page.waitForTimeout(1500)
    await snap('ai', 90, 294, 1020)
  }),
  visit({ width: 1440 }, async ({ page, open, snap }) => {
    await open('/search')
    await page.getByRole('button', { name: '看最適合我的' }).click()
    await page.waitForTimeout(1500)
    await snap('fit', 312, 234, 1096)
    await open('/dashboard/skills')
    await snap('skills', 306, 196, 1108)
  }),
  visit({}, async ({ page, open, scroll, snap }) => {
    await open('/search')
    await page.getByRole('button', { name: '看最適合我的' }).click()
    await page.getByRole('link', { name: /動態設計與微互動/ }).first().click()
    await page.waitForTimeout(1500)
    await scroll(553)
    await snap('course', 15, 84, 1170)
    await open('/dashboard/schedule')
    await scroll(700)
    await snap('schedule', 296, 98, 888)
  })
])
await browser.close()

/**
 * README 的操作動畫：用示範帳號走一遍，錄成 GIF。
 * 用 GIF 是因為 GitHub 會替它加上暫停鈕，設定「減少動態效果」的人不會一直看到它動。
 *
 *   npm run build && npx vite preview --port 4173
 *   node tools/share/demo.mjs [網址]      （需要 Playwright 與 ffmpeg）
 */
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const url = process.argv[2] ?? 'http://localhost:4173/'
const out = process.argv[3] ?? fileURLToPath(new URL('../../docs/images/demo.gif', import.meta.url))
const size = { width: 1200, height: 690 }

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: size, locale: 'zh-TW', timezoneId: 'Asia/Taipei' })
await context.clock.install({ time: new Date('2027-01-05T12:30:00+08:00') })
await context.addInitScript(() => {
  localStorage['xueyidian:auth'] ??= JSON.stringify({ userId: 'demo', accounts: [], demoName: '小凌' })
  /* 錄影看不到滑鼠，自己畫一個 */
  addEventListener('DOMContentLoaded', () => {
    const pointer = document.createElement('div')
    pointer.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;translate:600px 430px'
    pointer.innerHTML = '<svg width="24" height="24" viewBox="0 0 22 22"><path d="M3 2l15 9-6.6 1.4L8 19z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    document.documentElement.append(pointer)
    addEventListener('mousemove', (e) => { pointer.style.translate = `${e.clientX}px ${e.clientY}px` }, true)
  })
})
const page = await context.newPage()
page.setDefaultTimeout(8000)
const wait = (ms) => page.waitForTimeout(ms)

let at = [600, 430]
async function move(x, y, steps = 16) {
  const from = at
  for (let i = 1; i <= steps; i++) {
    const k = 1 - (1 - i / steps) ** 3
    await page.mouse.move(from[0] + (x - from[0]) * k, from[1] + (y - from[1]) * k)
    await wait(16)
  }
  at = [x, y]
}
async function press(target, after) {
  const box = await target.boundingBox()
  await move(box.x + box.width / 2, box.y + box.height / 2)
  await wait(180)
  await page.mouse.down(); await wait(60); await page.mouse.up()
  await wait(after)
}
const scroll = async (by, after) => { await page.evaluate((top) => scrollBy({ top, behavior: 'smooth' }), by); await wait(after) }
const menu = (name) => page.getByRole('navigation', { name: '主選單' }).getByRole('link', { name })

await page.goto(url)
await page.mouse.move(...at)
await wait(2200)

const dir = mkdtempSync(join(tmpdir(), 'demo-')), frames = []
const cdp = await context.newCDPSession(page)
cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  const file = `${String(frames.length).padStart(4, '0')}.jpg`
  writeFileSync(join(dir, file), Buffer.from(data, 'base64'))
  frames.push([file, metadata.timestamp])
  cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {})
})
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: size.width, maxHeight: size.height, everyNthFrame: 2 })

/* 首頁：選階段，轉盤跟著轉 */
await wait(300)
await press(page.getByText('還沒有方向', { exact: true }).first(), 1100)
await press(page.getByText('已經有目標', { exact: true }).first(), 1100)
/* 選課：依適配度排列，封面放大成課程頁，看適不適合自己。從選單進去，才不會出現第一次來的導覽 */
await press(menu('探索課程'), 900)
await press(page.getByRole('button', { name: '看最適合我的' }), 1000)
await scroll(330, 600)
await press(page.locator('main').getByRole('link', { name: /動態設計與微互動/ }).first(), 1200)
await scroll(560, 1600)
/* 課表：把週六早上的課拖到週三晚上 */
await press(menu('學習中心'), 900)
await scroll(700, 600)
const lesson = async (when) => { const r = await page.locator('button.lesson').filter({ hasText: when }).boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2] }
const [tuesday, evening] = await lesson('週二19:00'), [thursday] = await lesson('週四19:00')
await move(...await lesson('週六10:00')); await wait(200)
await page.mouse.down(); await wait(120)
await move((tuesday + thursday) / 2, evening, 34); await wait(350)
await page.mouse.up(); await wait(1300)
/* 能力指標：目前與目標差多少 */
await press(page.getByRole('link', { name: '能力指標' }).first(), 600)
await scroll(190, 1900)

await cdp.send('Page.stopScreencast')
await wait(200)
await browser.close()

/* 每一格停多久照實際時間，再轉成每秒 10 格 */
const list = frames.map(([file, time], i) => `file '${file}'\nduration ${Math.max(0.01, (frames[i + 1]?.[1] ?? time + 1.2) - time).toFixed(3)}`)
writeFileSync(join(dir, 'list.txt'), `${list.join('\n')}\nfile '${frames.at(-1)[0]}'\n`)
execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(dir, 'list.txt'), '-vf',
  'fps=10,scale=840:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', out])
rmSync(dir, { recursive: true })

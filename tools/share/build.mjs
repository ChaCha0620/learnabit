/**
 * 分享預覽圖與 GitHub 首圖：把 share.html 的兩個區塊存成圖片。
 *   public/share.jpg        1200×630，貼到 LINE、社群時出現（index.html 的 og:image）
 *   docs/images/banner.jpg  2400×1240，README 最上面
 *
 *   node tools/share/build.mjs   （需要 Playwright）
 */
import { createRequire } from 'node:module'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const at = (path) => fileURLToPath(new URL(path, import.meta.url))
mkdirSync(at('../../docs/images'), { recursive: true })

const browser = await chromium.launch()
for (const [id, file, scale] of [['card', '../../public/share.jpg', 1], ['banner', '../../docs/images/banner.jpg', 2]]) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1300 }, deviceScaleFactor: scale })
  await page.goto(new URL('share.html', import.meta.url).href)
  await page.evaluate(() => document.fonts.ready)
  await page.locator(`#${id}`).screenshot({ path: at(file), type: 'jpeg', quality: 90 })
}
await browser.close()

// @vitest-environment node
import { access, readFile } from 'node:fs/promises'
import { afterEach, describe, expect, it, vi } from 'vitest'
import config from '../vite.config.js'

const at = (path) => new URL(`../${path}`, import.meta.url)
const html = await readFile(at('index.html'), 'utf8')
const meta = (name) => html.match(new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`))?.[1]

/* JPEG 的高與寬寫在 SOF 區段 */
function sizeOf(jpeg) {
  let at = 2
  while (jpeg[at + 1] < 0xc0 || jpeg[at + 1] > 0xc3) at += 2 + jpeg.readUInt16BE(at + 2)
  return { width: jpeg.readUInt16BE(at + 7), height: jpeg.readUInt16BE(at + 5) }
}

describe('貼到 LINE、社群時的預覽', () => {
  afterEach(() => vi.unstubAllEnvs())

  it('標示的圖片真的在，寬高和寫的一樣，也夠小', async () => {
    const image = await readFile(at(meta('og:image').replace('%SITE_URL%', 'public')))
    expect(sizeOf(image)).toEqual({ width: Number(meta('og:image:width')), height: Number(meta('og:image:height')) })
    expect(image.length).toBeLessThan(300_000)
  })

  it('標題一行、說明兩行，聊天室才不會切掉', () => {
    expect(meta('og:title').length).toBeLessThan(20)
    expect(meta('og:description').length).toBeLessThan(40)
  })

  it('圖片要用完整的網址，不然聊天室讀不到：Vercel 用正式網域，其他地方用 SITE_URL', () => {
    const siteUrl = () => JSON.parse(config({ command: 'build', mode: 'production' }).define['import.meta.env.SITE_URL'])
    vi.stubEnv('SITE_URL', '')
    vi.stubEnv('VERCEL_ENV', 'production')
    vi.stubEnv('VERCEL_PROJECT_PRODUCTION_URL', 'xyd.vercel.app')
    expect(siteUrl()).toBe('https://xyd.vercel.app')
    vi.stubEnv('SITE_URL', 'https://example.com/learnabit/')
    expect(siteUrl()).toBe('https://example.com/learnabit')
  })
})

it('GitHub 說明頁用到的圖都在', async () => {
  const images = [...(await readFile(at('README.md'), 'utf8')).matchAll(/<img src="([^"]+)"/g)].map((m) => m[1])
  expect(images).toHaveLength(8)
  await Promise.all(images.map((path) => access(at(path))))
})

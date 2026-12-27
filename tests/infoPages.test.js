import { expect, it, vi } from 'vitest'

const features = vi.hoisted(() => ({}))
vi.mock('../src/utils/features.js', () => ({ features }))

/** 照開啟的功能，組出使用條款與隱私說明的文字 */
async function textOf(on) {
  Object.assign(features, { accounts: true, mail: false, ai: false, ...on })
  vi.resetModules()
  const { infoPages } = await import('../src/data/infoPages.js')
  return JSON.stringify([infoPages.terms, infoPages.privacy])
}

it('條款與隱私說明只寫有開的功能', async () => {
  const basic = await textOf()
  expect(basic).toContain('忘記時目前還不能自己重設')
  expect(basic).not.toMatch(/Gmail|Claude/)
  const all = await textOf({ mail: true, ai: true })
  expect(all).toMatch(/重設連結經由 Google 的 Gmail 寄出.*Claude/)
  expect(all).not.toContain('還不能自己重設')
  expect(await textOf({ accounts: false })).toContain('你的資料只存在這個瀏覽器')
})

import { expect, it, vi } from 'vitest'

const features = vi.hoisted(() => ({}))
vi.mock('../src/utils/features.js', () => ({ features }))

/** 照開啟的功能，組出說明頁的文字；預設是使用條款與隱私說明 */
async function textOf(on, pages = ['terms', 'privacy']) {
  Object.assign(features, { accounts: true, mail: false, ai: false, ...on })
  vi.resetModules()
  const { infoPages } = await import('../src/data/infoPages.js')
  return JSON.stringify(pages.map((page) => infoPages[page]))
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

it('有帳號的版本說明管理員看得到什麼、停權了怎麼辦', async () => {
  const cloud = await textOf()
  expect(cloud).toMatch(/網站的管理員：再加上你的 Email/)
  expect(cloud).toMatch(/停權期間.*\/issues/)
  expect(await textOf({ accounts: false })).not.toMatch(/管理員|停權/)
})

it('兩種版本都逛得到示範後台', async () => {
  for (const accounts of [true, false]) expect(await textOf({ accounts }, ['about'])).toContain('demoAdmin')
})

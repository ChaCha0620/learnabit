// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, h, ref } from 'vue'
import { createPinia } from 'pinia'
import AppIcon from '../src/components/common/AppIcon.vue'
import HeaderMenu from '../src/components/common/HeaderMenu.vue'
import SearchBox from '../src/components/common/SearchBox.vue'
import TourTip from '../src/components/search/TourTip.vue'
import router from '../src/router/index.js'

/* 新手導覽：泡泡要看得到，也不能妨礙人用搜尋和選單 */
const scrolled = vi.fn()
let app

function mount(render) {
  app = createApp({ render }).component('AppIcon', AppIcon).use(createPinia()).use(router)
  app.mount(document.body.appendChild(document.createElement('div')))
}

beforeEach(() => {
  scrolled.mockClear()
  Element.prototype.scrollIntoView = scrolled
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
})
afterEach(() => {
  app.unmount()
  document.body.innerHTML = ''
})

/* 指著的內容比較高時，泡泡會掉到畫面外，找不到「下一步」 */
it.each([['輪到這一步才出現', false], ['和搜尋結果一起出現', true]])('泡泡%s，會捲到看得見', async (_, atOnce) => {
  const show = ref(atOnce)
  mount(() => h(TourTip, { show: show.value, step: 2, hasNext: true }, () => '說明'))
  show.value = true
  await vi.waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1))
})

it.each([
  ['搜尋建議', SearchBox, (input) => { input.focus(); input.value = 'React'; input.dispatchEvent(new Event('input')) }],
  ['選單', HeaderMenu, (button) => button.click()]
])('%s開著時，Esc 只關掉它；再按一次才輪到導覽', async (_, component, open) => {
  const endTour = vi.fn()
  mount(() => h('div', { onKeydown: endTour }, h(component)))
  const el = document.querySelector('[aria-expanded]')
  const esc = () => el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  const expanded = (on) => vi.waitFor(() => expect(el.getAttribute('aria-expanded')).toBe(String(on)))
  open(el)
  await expanded(true)
  esc()
  await expanded(false)
  expect(endTour).not.toHaveBeenCalled()
  esc()
  expect(endTour).toHaveBeenCalledTimes(1)
})

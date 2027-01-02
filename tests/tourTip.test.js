// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp, h, ref } from 'vue'
import AppIcon from '../src/components/common/AppIcon.vue'
import TourTip from '../src/components/search/TourTip.vue'

/* 新手導覽的泡泡：指著的內容比較高時會掉到畫面外，一出現就要捲到看得見，不然找不到「下一步」 */
const scrolled = vi.fn()
const show = ref(false)
let app

function open(on) {
  show.value = on
  app = createApp({ render: () => h(TourTip, { show: show.value, step: 2, hasNext: true }, () => '說明') }).component('AppIcon', AppIcon)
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

it('輪到這一步才出現的泡泡，會捲到看得見', async () => {
  open(false)
  show.value = true
  await vi.waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1))
})

it('和搜尋結果一起出現的泡泡（第 2 步），也會捲到看得見', async () => {
  open(true)
  await vi.waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1))
})

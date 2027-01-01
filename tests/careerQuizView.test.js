// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import AppIcon from '../src/components/common/AppIcon.vue'
import SideHustleQuiz from '../src/components/home/SideHustleQuiz.vue'
import { quizQuestions } from '../src/data/careerQuiz.js'
import router from '../src/router/index.js'
import { useProfileStore } from '../src/stores/profile.js'
import { rankCareers } from '../src/utils/careerQuiz.js'

/* 潛力測驗的畫面：答案隨時存檔，所以每一種「做到一半就離開」都要能接著走 */
const answers = Object.fromEntries(quizQuestions.map((q, i) => [i, q.type === 'multi' ? [q.options[0].value] : q.options[0].value]))
let app, profile

const button = (name) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(name) || b.ariaLabel === name)
const press = async (name) => (await vi.waitFor(() => button(name) ?? expect.fail(`找不到「${name}」`))).click()
const see = (text) => vi.waitFor(() => expect(document.body.textContent).toContain(text))

function open(quiz) {
  profile.quiz = quiz
  app = createApp(SideHustleQuiz).component('AppIcon', AppIcon).use(router)
  app.mount(document.body.appendChild(document.createElement('div')))
}

beforeEach(() => {
  setActivePinia(createPinia())
  profile = useProfileStore()
  /* jsdom 沒有捲動，也不知道什麼東西看得到 */
  Element.prototype.scrollTo = () => {}
  vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
})
afterEach(() => {
  app.unmount()
  document.body.innerHTML = ''
})

it('答完第 8 題就關掉，再回來看結果：沒有點方向卡也能往下走', async () => {
  open({ answers, done: true, picked: null })
  await see('分析完成')
  await press('探索此方向的課程')
  await see('個人化推薦')
  expect(profile.quiz.picked).toBe(rankCareers(answers)[0].key)
  expect(profile.prefs.domains).toContain(rankCareers(answers)[0].key)
})

it('「分析結果」和下一頁的按鈕在同一個位置：連點兩下，不會跳過分析、直接把答案送出去', async () => {
  const last = quizQuestions.length - 1
  const { [last]: _, ...rest } = answers
  open({ answers: rest, done: false, picked: null })
  const option = quizQuestions[last].options[0]
  await press(option.label)
  await press('分析結果')
  await press('探索此方向的課程')
  await new Promise((r) => setTimeout(r, 100))
  await see('分析完成')
  expect(profile.quiz.picked).toBe(null)
})

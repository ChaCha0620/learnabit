// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, effectScope, h, nextTick, ref } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { courseFacts, gapFacts } from '../server/ai/facts.js'
import { inputs } from '../server/ai/input.js'
import LinkedText from '../src/components/common/LinkedText.vue'
import { useAiText } from '../src/composables/useAiText.js'
import { useFit } from '../src/composables/useFit.js'
import { quizQuestions } from '../src/data/careerQuiz.js'
import { courses } from '../src/data/courses.js'
import { getLessons } from '../src/data/curriculum.js'
import { careerGoals, careerTechOptions } from '../src/data/diagnosis/career.js'
import { domains } from '../src/data/domains.js'
import { useLearningStore } from '../src/stores/learning.js'
import { useProfileStore } from '../src/stores/profile.js'
import { careerPayload, userPayload } from '../src/utils/aiPayload.js'
import { duration } from '../src/utils/format.js'
import { fitOf } from '../src/utils/fit.js'
import { getTopGaps } from '../src/utils/skillAnalysis.js'

vi.mock('../src/utils/features.js', () => ({ features: { accounts: true, mail: true, ai: true } }))

/* 送出去的內容會經過 JSON，後端再檢查一次 */
const received = (kind, body) => inputs[kind].parse(JSON.parse(JSON.stringify(body)))

describe('送給 AI 的內容', () => {
  beforeEach(() => {
    const pinia = createPinia()
    createApp({}).use(pinia)
    setActivePinia(pinia)
  })

  /* 三種人：剛做完診斷、上了一半的課、自評過能力又指定想補的項目 */
  const people = {
    新手: [{ domains: ['frontendDev'], level: 0, hours: 3 }, {}, [], {}],
    在職進修: [{ domains: ['uiuxDesign', 'frontendDev'], level: 1, levels: { uiuxDesign: 2 }, interests: [careerTechOptions.uiux[0]], hints: careerGoals[0].keywords, hours: null }, { 'uiuxDesign.uxResearch': 55 }, [31], { 32: 0.4, 3: 1, 4: 0 }],
    指定能力: [{ domains: ['dataScience'], level: 1, skills: ['dataScience.python', 'dataScience.statistics'], hours: 7.5 }, { 'dataScience.python': 40 }, [], { 52: 0.3, 54: 1 }]
  }
  it.each(Object.entries(people))('%s：後端算出來的適配度、依據和缺口都和畫面一樣', (_, [prefs, selfSkills, known, studying]) => {
    const profile = useProfileStore(), learning = useLearningStore()
    Object.assign(profile, { prefs: { domains: [], level: null, levels: {}, skills: [], interests: [], hints: [], hours: null, ...prefs }, selfSkills, known })
    learning.enrolledIds = Object.keys(studying).map(Number)
    learning.completions = Object.fromEntries(Object.entries(studying).map(([id, part]) => {
      const lessons = getLessons(Number(id))
      return [id, Object.fromEntries(lessons.slice(0, Math.round(lessons.length * part)).map((l) => [l.no, new Date().toISOString()]))]
    }))
    const { fit, user } = useFit()
    const me = userPayload(user.value, learning.enrolledCourses)

    let compared = 0
    for (const course of courses) {
      const here = fit(course)
      if (!here) continue
      compared++
      const there = received('course', { id: course.id, user: me })
      expect(fitOf(course, there.user)).toEqual(here)
      const facts = courseFacts(there)
      expect(facts).toContain(`適配度的結論是「${here.verdict.label}」`)
      const [, met, unmet] = facts.match(/。符合的條件：(.+)\n不符合的條件：(.+)/)
      /* 難易度的句子換過主詞，只看有沒有放對邊 */
      for (const c of here.criteria) expect(c.ok ? met : unmet).toContain(/^[比對]你/.test(c.text) ? '程度，這門課對你來說' : `${c.label}，${c.text.split('，約 +')[0]}`)
      expect(facts).not.toMatch(/\d 分(?!鐘)/)
    }
    expect(compared).toBeGreaterThan(70)

    for (const { key: path } of domains) {
      const gaps = getTopGaps(user.value.dimensionsOf(path))
      const there = received('gaps', { path, hours: 5, user: me })
      expect(getTopGaps(there.user.dimensionsOf(path))).toEqual(gaps)
      const facts = gapFacts(there)
      expect(facts ?? '').not.toMatch(/\d 分(?!鐘)/)
      for (const g of gaps) expect(facts).toContain(`（key ${g.key}）「${g.label}」：`)
    }
    for (const c of learning.enrolledCourses) expect(duration(me.enrolled.find((e) => e.id === c.id).left)).toBe(duration(c.hoursLeft))
  })

  it('上完的課全部都會送到，剩餘時數不會因為小數變成負的而被略過', () => {
    const learning = useLearningStore()
    learning.enrolledIds = courses.map((c) => c.id)
    learning.completions = Object.fromEntries(courses.map((c) => [c.id, Object.fromEntries(getLessons(c.id).map((l) => [l.no, 'x']))]))
    const { completedIds } = received('gaps', { path: 'frontendDev', hours: 5, user: userPayload(useFit().user.value, learning.enrolledCourses) }).user
    expect(completedIds).toHaveLength(courses.length)
  })

  it('測驗的答案照題目順序送出，不含使用者自己打的文字', () => {
    const answers = Object.fromEntries(quizQuestions.map((q, i) => [i, q.type === 'multi' ? [q.options[1].value, q.options[0].value] : q.options[0].value]))
    const body = careerPayload({ answers, key: 'frontendDev', level: 0, hours: 5, courses: [1, 2] })
    expect(received('career', body).answers[0]).toBe(quizQuestions[0].options[0].value)
    expect(received('career', body).answers).toHaveLength(8)

    const me = userPayload({ prefs: null, selfSkills: {}, known: [], name: '小林', email: 'ling@example.com' }, [{ id: 1, progress: 50, hoursLeft: 1.25, title: '不用送', notes: '我的筆記' }])
    expect(me).toEqual({ prefs: null, selfSkills: {}, known: [], enrolled: [{ id: 1, progress: 50, left: 1.25 }] })
  })
})

describe('說明文字', () => {
  it('提到的課可以點過去；其他「」裡的字和正在看的那一門不用', () => {
    const app = createApp(() => h(LinkedText, { text: '你擅長「視覺美感」，先上「HTML/CSS 網頁切版」2 週，再回來上「團隊看板工具」。', here: courses.find((c) => c.title === '團隊看板工具').id }))
    app.component('router-link', { props: ['to'], render() { return h('a', { href: `${this.to.name}/${this.to.params.id}` }, this.$slots.default()) } })
    const root = document.createElement('div')
    app.mount(root)
    expect([...root.querySelectorAll('a')].map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['HTML/CSS 網頁切版', 'courseDetail/1']])
    expect(root.textContent.replaceAll('\u00a0', ' ')).toBe('你擅長「視覺美感」，先上「HTML/CSS 網頁切版」2 週，再回來上「團隊看板工具」。')
  })
})

describe('AI 說明的狀態', () => {
  /* 每個測試用不同的內容，才不會用到前一個測試寫好的 */
  let requests, n = 0
  beforeEach(() => {
    vi.useFakeTimers()
    requests = []
    vi.stubGlobal('fetch', vi.fn((url, { body }) => new Promise((resolve) => {
      requests.push({ url, body: JSON.parse(body), reply: async (status, data) => { resolve({ ok: status < 400, status, json: async () => data }); await vi.advanceTimersByTimeAsync(0) } })
    })))
    return () => { vi.useRealTimers(); vi.unstubAllGlobals() }
  })
  const start = (options) => {
    const body = ref({ n: ++n }), scope = effectScope()
    return { body, scope, ai: scope.run(() => useAiText('career', () => body.value, options)) }
  }

  it('按了才寫；寫好之後換回同樣的內容不用再等', async () => {
    const { body, ai } = start()
    expect(ai).toMatchObject({ on: true, status: 'idle', text: null })
    ai.write()
    expect(ai.status).toBe('writing')
    expect(requests).toMatchObject([{ url: '/api/ai/career', body: body.value }])
    await requests[0].reply(200, { analysis: '寫好了' })
    expect(ai).toMatchObject({ status: 'done', text: { analysis: '寫好了' } })

    const before = body.value
    body.value = { n: ++n }
    await nextTick()
    expect(ai).toMatchObject({ status: 'idle', text: null })
    body.value = { ...before }
    await nextTick()
    await vi.advanceTimersByTimeAsync(0)
    expect(ai).toMatchObject({ status: 'done', text: { analysis: '寫好了' } })
    expect(requests).toHaveLength(1)
  })

  it('自動寫：一打開就送，之後連續調整只送最後一次', async () => {
    const { body, ai } = start({ auto: true })
    expect(ai.status).toBe('writing')
    await vi.advanceTimersByTimeAsync(0)
    expect(requests).toHaveLength(1)
    for (let i = 0; i < 4; i++) {
      body.value = { n: ++n }
      await nextTick()
      await vi.advanceTimersByTimeAsync(300)
    }
    expect(ai.status).toBe('writing')
    await vi.advanceTimersByTimeAsync(700)
    expect(requests).toHaveLength(2)
    expect(requests[1].body).toEqual({ n })
  })

  it('內容換了，晚到的舊回答不會蓋掉現在的', async () => {
    const { body, ai } = start({ auto: true })
    await vi.advanceTimersByTimeAsync(0)
    body.value = { n: ++n }
    await nextTick()
    await vi.advanceTimersByTimeAsync(700)
    await requests[1].reply(200, { analysis: '新的' })
    await requests[0].reply(200, { analysis: '舊的' })
    expect(ai.text).toEqual({ analysis: '新的' })
  })

  it('失敗時說原因，可以再試一次', async () => {
    const { ai } = start()
    ai.write()
    await requests[0].reply(503, { error: { code: 'ai_quota', message: '今天的 AI 額度用完了，明天再試' } })
    expect(ai).toMatchObject({ status: 'failed', error: { code: 'ai_quota', message: '今天的 AI 額度用完了，明天再試' }, text: null })
    ai.write()
    await requests[1].reply(200, { analysis: '這次好了' })
    expect(ai).toMatchObject({ status: 'done', error: null, text: { analysis: '這次好了' } })
  })

  it('使用者說不要 AI 時不會送出，之前寫好的也不拿出來', async () => {
    const { ai, body } = start()
    ai.write()
    await requests[0].reply(200, { analysis: '寫好了' })
    const again = effectScope().run(() => useAiText('career', () => body.value, { auto: true, wanted: false }))
    await vi.advanceTimersByTimeAsync(0)
    expect(again).toMatchObject({ on: false, status: 'idle', text: null })
    expect(requests).toHaveLength(1)
  })

  /* 記在整個模組裡，所以放在最後 */
  it('這個地區不能用：說出原因，之後就不再出現 AI 的按鈕', async () => {
    const { ai } = start()
    ai.write()
    await requests[0].reply(403, { error: { code: 'ai_region', message: 'AI 說明還沒有開放給你所在的地區' } })
    expect(ai).toMatchObject({ on: true, status: 'failed', error: { code: 'ai_region' } })
    expect(start({ auto: true }).ai).toMatchObject({ on: false, status: 'idle' })
    expect(requests).toHaveLength(1)
  })
})

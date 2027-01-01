import { describe, expect, it } from 'vitest'
import { courses, getCourse, levelRank } from '../src/data/courses.js'
import { domains, getDomain } from '../src/data/domains.js'
import { pathSkills } from '../src/data/skills.js'
import { ancestorsOf, describePrefs, fitOf, inOrder, levelFor, levelIn, mainSkills, matchesKeyword, missingPrereqs, pathTo, prereqStatus, rankByFit, suggestModules, weeksFor, weekSpans } from '../src/utils/fit.js'
import { getPathDimensions } from '../src/utils/skillAnalysis.js'

/* 組出一位使用者：選課條件＋已擁有的課 */
function person(prefs, extra = {}) {
  const user = { prefs, ownedIds: [], known: [], selfSkills: {}, ...extra }
  return { ...user, dimensionsOf: (path) => getPathDimensions(path, [], user) }
}
/* 已經在站上學完幾門課，能力分數跟著加上去 */
function graduate(ids, user) {
  const done = { ...user, ownedIds: ids, completedIds: ids }
  return { ...done, dimensionsOf: (path) => getPathDimensions(path, ids.map((id) => ({ id, progress: 100 })), done) }
}
const top = (user) => rankByFit(courses, user).items[0].course

describe('適配度', () => {
  it('沒有任何條件時不給分數，也不改變順序', () => {
    expect(fitOf(courses[0], person(null))).toBeNull()
    expect(fitOf(courses[0], person({ domains: [], skills: [], level: null }))).toBeNull()
    const { items, top: best } = rankByFit(courses, person(null))
    expect(items.map((i) => i.course)).toEqual(courses)
    expect(best).toBeNull()
  })

  it.each(domains.map((d) => [d.label, d.key]))('%s：新手先看到基礎課，有經驗先看到實戰課', (_, key) => {
    for (const [level, name] of [[0, '基礎'], [1, '進階'], [2, '實戰']]) {
      const best = top(person({ domains: [key], level }))
      expect(getDomain(best.category).key).toBe(key)
      expect(best.level).toBe(name)
    }
  })

  it('指定想補的能力時，第一名一定補得到', () => {
    const best = top(person({ domains: ['uiuxDesign'], level: 0, skills: ['uiuxDesign.uxResearch'] }))
    expect(best.id).toBe(32)
  })

  it('缺口沒有加分時說得出原因：沒教到、不在指定的能力裡，還是已經達標', () => {
    const gap = (id, user) => fitOf(getCourse(id), user).criteria.find((c) => c.key === 'gap')
    const drawing = person({ domains: ['graphicDesign'], level: 0 })
    expect(gap(3, drawing)).toMatchObject({ ok: false, text: '不會增加平面設計的能力' })
    expect(gap(3, person({ domains: ['frontendDev'], level: 0, skills: ['frontendDev.htmlCss'] }))).toMatchObject({ ok: false, text: '不會補到你想加強的能力' })
    const expert = person({ domains: ['frontendDev'], level: 2 }, { selfSkills: Object.fromEntries(getPathDimensions('frontendDev', [], {}).map((d) => [`frontendDev.${d.key}`, 100])) })
    expect(gap(3, expert)).toMatchObject({ ok: false, text: '這部分的能力你已經達標' })
  })

  it('分數介於 5–99，而且和說明一致', () => {
    const user = person({ domains: ['frontendDev'], level: 0, skills: [], hours: 3 })
    for (const c of courses) {
      const fit = fitOf(c, user)
      expect(fit.percent).toBeGreaterThanOrEqual(5)
      expect(fit.percent).toBeLessThanOrEqual(99)
      expect(fit.percent).toBeGreaterThanOrEqual(fit.verdict.min)
      /* 還缺先修、程度不合或領域不同，都不能說很適合 */
      if (fit.criteria.some((x) => !x.ok && ['interest', 'level', 'prereq'].includes(x.key))) expect(fit.verdict.label).not.toBe('很適合你')
    }
    expect(fitOf(getCourse(8), user).verdict.label).toBe('先不建議')
    expect(fitOf(getCourse(52), user).verdict.label).toBe('先不建議')
  })

  it('已擁有與已經會的課不打分數，也不會是最推薦', () => {
    const prefs = { domains: ['frontendDev'], level: 0 }
    const best = rankByFit(courses, person(prefs)).top
    const after = rankByFit(courses, person(prefs, { ownedIds: [best] }))
    expect(after.top).not.toBe(best)
    expect(after.items.find((i) => i.course.id === best).fit).toBeNull()
    expect(rankByFit([getCourse(best)], person(prefs, { known: [best] })).top).toBeNull()
  })

  it('在學後面的課，就不再推薦前面的', () => {
    const prefs = { domains: ['frontendDev'], level: 1 }
    const basic = getCourse(3)
    expect(fitOf(basic, person(prefs, { ownedIds: [5] }))).toMatchObject({ verdict: { label: '先不建議' } })
    expect(suggestModules(person(prefs, { ownedIds: [2, 5] }), { domain: 'frontendDev', count: 3 })).not.toContain(basic)
  })

  it('最適合的都不到 60 分時，不標最推薦', () => {
    const projects = courses.filter((c) => c.level === '實戰')
    expect(rankByFit(projects, person({ domains: ['frontendDev'], level: 0 })).top).toBeNull()
  })
})

describe('React 與 Vue 擇一', () => {
  const prefs = { domains: ['frontendDev'], level: 1 }
  const vue = courses.filter((c) => c.topic === 'Vue')

  it('已經在學 React，就不推薦 Vue，也不假設他會 Vue 基礎', () => {
    const user = person(prefs, { ownedIds: [2, 5] })
    vue.forEach((c) => {
      const fit = fitOf(c, user)
      expect(fit.percent).toBeLessThan(60)
      expect(fit.criteria[0]).toMatchObject({ ok: false, text: '你已經在學 React，和 Vue 擇一就好' })
    })
    expect(suggestModules(user, { domain: 'frontendDev', count: 3 }).some((c) => c.topic === 'Vue')).toBe(false)
  })

  it('兩邊都還沒開始、已經在學 Vue，或說了想學 Vue，就照一般規則算', () => {
    const [basic] = vue.filter((c) => c.level === '進階')
    expect(fitOf(basic, person(prefs)).percent).toBeGreaterThanOrEqual(80)
    expect(fitOf(basic, person(prefs, { ownedIds: [5, vue.find((c) => c.level === '基礎').id] })).percent).toBeGreaterThanOrEqual(80)
    const wants = person({ ...prefs, interests: [{ label: 'Vue', keywords: ['vue'] }] }, { ownedIds: [5] })
    expect(fitOf(basic, wants).criteria[0].ok).toBe(true)
  })
})

describe('先修', () => {
  const status = (id, extra) => Object.fromEntries(prereqStatus(getCourse(id), person(null, extra)).map((p) => [p.course.id, p.status]))

  it('依已擁有、已經會、程度推測與還沒學過分開顯示', () => {
    expect(status(8)).toEqual({ 1: 'missing', 2: 'missing', 3: 'missing', 5: 'missing' })
    expect(status(8, { ownedIds: [1], known: [2] })).toMatchObject({ 1: 'owned', 2: 'known', 3: 'missing' })
    expect(status(8, { prefs: { domains: ['frontendDev'], level: 1 } })).toEqual({ 1: 'assumed', 2: 'assumed', 3: 'assumed', 5: 'missing' })
    /* 別的領域不能推測 */
    expect(status(8, { prefs: { domains: ['uiuxDesign'], level: 2 } })[2]).toBe('missing')
  })

  it('學過後面的課，前面的先修就算具備', () => {
    expect(missingPrereqs(getCourse(8), person(null, { ownedIds: [5] })).map((c) => c.id)).toEqual([1])
  })

  it('要先學的課含先修的先修；照順序上，每一門輪到時先修都學過了', () => {
    const newcomer = (course) => person({ domains: [getDomain(course.category).key], level: 0 })
    for (const course of courses) {
      const path = pathTo(course, newcomer(course)), learned = []
      missingPrereqs(course, newcomer(course)).forEach((m) => expect(path).toContain(m))
      for (const c of [...path, course]) {
        expect(missingPrereqs(c, { ...newcomer(course), known: learned })).toEqual([])
        learned.push(c.id)
      }
    }
    expect(pathTo(getCourse(8), person(null, { ownedIds: [5] })).map((c) => c.id)).toEqual([1])
  })

  it('排出來的順序，先修一定在前面', () => {
    const list = inOrder(courses)
    expect(list).toHaveLength(courses.length)
    const at = new Map(list.map((c, i) => [c.id, i]))
    list.forEach((c) => c.requires.forEach((r) => expect(at.get(r)).toBeLessThan(at.get(c.id))))
  })

  it('同樣的課，不管怎麼選到的順序都一樣', () => {
    const ids = (list) => inOrder(list).map((c) => c.id)
    expect(ids([...courses].reverse())).toEqual(ids(courses))
  })
})

describe('建議組合', () => {
  it.each(domains.map((d) => [d.label, d.key]))('%s：接得起來，而且二選一的主題只有一個', (_, key) => {
    for (const level of [0, 1, 2]) {
      const user = person({ domains: [key], level })
      const list = suggestModules(user, { domain: key })
      expect(list.length).toBeGreaterThan(0)
      const ids = new Set(list.map((c) => c.id))
      const needed = ancestorsOf(ids)
      list.forEach((c) => {
        expect(getDomain(c.category).key === key || needed.has(c.id)).toBe(true)
        missingPrereqs(c, user).forEach((m) => expect(ids.has(m.id)).toBe(true))
      })
      const either = getDomain(key).either || []
      expect(new Set(list.map((c) => c.topic).filter((t) => either.includes(t))).size).toBeLessThanOrEqual(1)
      expect(levelRank(list[0].level)).toBeLessThanOrEqual(levelRank(list.at(-1).level))
    }
  })

  const titles = (user, domain) => suggestModules(user, { domain }).map((c) => c.title)

  it('先修在別的領域也會一起排進來：沒寫過程式的人學後端，要先會 JavaScript 才能學 Node.js', () => {
    const path = ['JavaScript 核心', 'Node.js 後端入門', 'SQL 資料庫設計與查詢', 'RESTful API 設計']
    const user = person({ domains: ['backendDev'], level: 0 })
    expect(titles(user, 'backendDev')).toEqual(path)
    expect(titles({ ...user, known: [2] }, 'backendDev')).toEqual(path.slice(1))
  })

  it('選好一門就當作上完了再看下一門，不會都在補同一項能力', () => {
    const rated = (scores) => person({ domains: ['productStrategy'], level: null }, { selfSkills: Object.fromEntries(Object.entries(scores).map(([key, score]) => [`productStrategy.${key}`, score])) })
    /* 前兩門已經補到數據與產品基礎，第三門換成還沒人教的敏捷 */
    expect(titles(rated({ pmBasic: 0, marketResearch: 25, dataDecision: 50, agile: 0, growthHack: 0 }), 'productStrategy')).toEqual(['產品經理入門', '需求文件與 User Story', '敏捷與 Scrum'])
  })
})

it('每週時間多少不會改變學習順序：入門課一定先上', () => {
  const pathOf = (key, hours) => suggestModules(person({ domains: [key], level: 0, hours }), { domain: key }).map((c) => c.title)
  for (const hours of [2, 5, 10]) {
    expect(pathOf('productStrategy', hours)[0]).toBe('產品經理入門')
    expect(pathOf('uiuxDesign', hours)[0]).toBe('UI/UX 設計入門')
  }
})

it('建議的起點不放比程度低的課，除非使用者說想加強或自評還不會', () => {
  const prefs = { domains: ['dataScience'], level: 1 }
  const levelsOf = (user) => suggestModules(user, { domain: 'dataScience' }).map((c) => c.level)
  expect(levelsOf(person(prefs))).not.toContain('基礎')
  expect(levelsOf(person({ ...prefs, skills: ['dataScience.statistics'] }))).toContain('基礎')
  expect(levelsOf(person(prefs, { selfSkills: { 'dataScience.statistics': 0 } }))).toContain('基礎')
})

describe('程度', () => {
  const textOf = (course, user) => fitOf(course, user).criteria.find((c) => c.key === 'level')?.text

  it('每個領域分開看；選了方向之後，沒提過的領域當作新手', () => {
    const prefs = { domains: ['frontendDev', 'uiuxDesign'], levels: { frontendDev: 0, uiuxDesign: 2 } }
    expect([levelIn(prefs, 'frontendDev'), levelIn(prefs, 'uiuxDesign'), levelIn(prefs, 'dataScience')]).toEqual([0, 2, 0])
    expect(levelIn({ domains: [], level: 1 }, 'dataScience')).toBe(1)
    expect(levelIn({ domains: ['dataScience'], level: null }, 'dataScience')).toBeNull()

    const user = person(prefs)
    const best = (key) => rankByFit(courses.filter((c) => getDomain(c.category).key === key), user).items[0].course.level
    expect([best('frontendDev'), best('uiuxDesign')]).toEqual(['基礎', '實戰'])
    expect(describePrefs(prefs)).toEqual(['前端開發・新手', 'UI/UX 設計・有經驗'])
    expect(describePrefs({ ...prefs, levels: { frontendDev: 1, uiuxDesign: 1 } })).toEqual(['前端開發', 'UI/UX 設計', '懂基礎'])
  })

  it('用到的能力評過分，就依那幾項的分數判斷，而不是整個領域', () => {
    const user = person({ domains: ['frontendDev'], levels: { frontendDev: 1 } }, { selfSkills: { 'frontendDev.htmlCss': 50, 'frontendDev.responsive': 50, 'frontendDev.javascript': 0 } })
    expect(levelFor(getCourse(1), user)).toBe(2)
    expect(levelFor(getCourse(2), user)).toBe(0)
    expect(prereqStatus(getCourse(8), user).map((p) => p.status).slice(0, 2)).toEqual(['assumed', 'missing'])
  })

  it('在站上學完的課只算那一門：上完 Python 不會被當成也會 Pandas', () => {
    const zero = Object.fromEntries(pathSkills.dataScience.dimensions.map((d) => [`dataScience.${d.key}`, 0]))
    const [python, pandas] = ['Python 入門', 'Pandas 資料處理'].map((title) => courses.find((c) => c.title === title))
    const user = graduate([python.id], person({ domains: ['dataScience'], levels: { dataScience: 0 } }, { selfSkills: zero }))
    const later = courses.find((c) => c.requires.includes(pandas.id))
    expect(prereqStatus(later, user).find((p) => p.course.id === pandas.id).status).toBe('missing')
    expect(textOf(pandas, user)).toBe('基礎程度剛好')
  })

  it('先修都學完了，難一級的課也算程度剛好；只買還沒上完不算', () => {
    const prefs = { domains: ['frontendDev'], level: 0 }
    const next = getCourse(5)
    expect(textOf(next, person(prefs, { ownedIds: [2, 3] }))).toBe('比你現在的程度難一些')
    const done = person(prefs, { ownedIds: [2, 3], completedIds: [2, 3] })
    expect(textOf(next, done)).toBe('先修都學完了，剛好接著學')
    expect(fitOf(next, done).percent).toBeGreaterThanOrEqual(80)
  })
})

it('每一步在第幾週：從第 1 週開始，一步接一步，最後一步剛好是總週數', () => {
  expect(weekSpans([{ hours: 8 }, { hours: 6 }, { hours: 5 }, { hours: 5 }], 5)).toEqual(['第 1–2 週', '第 2–3 週', '第 3–4 週', '第 4–5 週'])
  expect(weekSpans([{ hours: 5 }, { hours: 2 }, { hours: 3 }], 5)).toEqual(['第 1 週', '第 2 週', '第 2 週'])
  for (const { key } of domains) for (const perWeek of [1, 2.5, 3, 7.5, 20]) {
    const list = suggestModules(person({ domains: [key], level: 0 }), { domain: key })
    const spans = weekSpans(list, perWeek).map((text) => text.match(/\d+/g).map(Number))
    expect(spans[0][0]).toBe(1)
    spans.slice(1).forEach(([from], i) => expect(from - spans[i].at(-1)).toBeOneOf([0, 1]))
    expect(spans.at(-1).at(-1)).toBe(weeksFor(list.reduce((sum, c) => sum + c.hours, 0), perWeek))
  }
})

it('課程主要教的能力：加分最多的排第一，順便用到的不列', () => {
  for (const c of courses) {
    const skills = mainSkills(c)
    expect(skills.length, c.title).toBeGreaterThan(0)
    skills.forEach((s) => expect(s.impact, c.title).toBeGreaterThanOrEqual(skills[0].impact / 2))
  }
  expect(mainSkills(getCourse(2))[0].id).toBe('frontendDev.javascript')
})

it('英文關鍵字以單字比對', () => {
  expect(matchesKeyword('build components', 'ui')).toBe(false)
  expect(matchesKeyword('ui/ux 設計', 'ui')).toBe(true)
  expect(matchesKeyword('ci/cd 部署', 'ci/cd')).toBe(true)
})

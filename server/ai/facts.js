/**
 * 交給 AI 的事實：全部由網站的規則算好，AI 只負責說清楚。
 * 檢查文章時也以這份為準（check.js），所以名稱和數字的寫法要和頁面一致。
 * 頁面上已經有的分數不放進來，改成一句話說到什麼程度；給了分數，AI 就會照抄，不會去解釋。
 */
import { careers, quizQuestions } from '../../src/data/careerQuiz.js'
import { getCourse, levelRank } from '../../src/data/courses.js'
import { getDomain } from '../../src/data/domains.js'
import { rankCareers } from '../../src/utils/careerQuiz.js'
import { chosenInstead, describePrefs, fitOf, levelFor, pathTo, prereqStatus, userLevels, weeksFor } from '../../src/utils/fit.js'
import { duration, spaced } from '../../src/utils/format.js'
import { getCoursesForGap, getEstimatedGain, getHelpfulCourses, getTopGaps } from '../../src/utils/skillAnalysis.js'

const lines = (list) => list.filter((line) => typeof line === 'string').join('\n')
const all = (items, none = '沒有') => (items.length ? items.join('；') : none)
const names = (courses) => courses.map((c) => `「${c.title}」`).join('、')
/* 先修的先修也算進去，AI 才不會叫人從還上不了的那一門開始 */
const before = (course, user) => {
  const path = pathTo(course, user)
  return path.length > 1 ? `要先依序上${names(path)}` : path.length ? `要先上${names(path)}` : ''
}
/* 站上的課表每次排 30 分鐘或 1 小時，AI 建議怎麼分配時間時就用這兩種 */
const pace = (hours) => `每週能上課 ${hours} 小時，${Number.isInteger(hours) ? `每次 1 小時是每週 ${hours} 次，` : ''}每次 30 分鐘是每週 ${Math.round(hours * 2)} 次`
const standing = ({ current, gap }) => (!gap ? '已經達標' : gap <= 15 ? '快達標了' : current < 5 ? '幾乎還沒有基礎' : current < 45 ? '剛起步' : '有基礎，還差一段')
/* 上完一門課，能把某項能力的差距補掉多少 */
const LITTLE = '幫助不大'
const covers = (gain, gap) => (gain >= gap ? '上完就能達標' : gain >= gap / 2 ? '能補上一大半' : gain >= gap / 5 ? '能補上一部分，但還不到目標' : LITTLE)
/* 四項能力指標只說最高和最低的，中間的常常同分；都差不多就不分強弱 */
function strengths(scores) {
  const values = scores.map((s) => s.value), top = Math.max(...values), low = Math.min(...values)
  const list = (some) => some.map((s) => `「${s.label}」`).join('、')
  if (top - low < 10) return `${list(scores)}都差不多`
  return `讀者最拿手的是${list(scores.filter((s) => s.value === top))}，最需要練的是${list(scores.filter((s) => s.value === low))}`
}
const labelOf = (index, value) => quizQuestions[index].options.find((o) => o.value === value).label
/* 第 6、7 題答的是同意或不同意，單獨看不出意思，先換成一句話 */
const LEANINGS = { 5: ['先規劃好再開始', '隨性發揮'], 6: ['先動手試做', '先把文件看完'] }
function answerOf(index, value) {
  if (!LEANINGS[index]) return [value].flat().map((v) => `「${labelOf(index, v)}」`).join('、')
  const [degree, stance] = value.split('-')
  const [toward, from] = stance === 'agree' ? LEANINGS[index] : LEANINGS[index].toReversed()
  return `${degree === 'strongly' ? '很' : '稍微'}偏向${toward}，不是${from}`
}

/** 斜槓潛力測驗：為什麼是這個方向，以及學習路徑的每一步 */
export function careerFacts({ answers, key, level, hours, courses: ids }) {
  const ranked = rankCareers(answers)
  const career = ranked.find((c) => c.key === key)
  const table = careers.find((c) => c.key === key)
  const [field, , , skills, direction, , , side] = answers
  const unrelated = [
    !table.field[field] && `背景「${labelOf(0, field)}」`,
    ...skills.filter((s) => !table.skills[s]).map((s) => `擅長「${labelOf(3, s)}」`),
    !table.direction[direction] && `最想投入「${labelOf(4, direction)}」`,
    !table.side[side] && `空閒時會想「${labelOf(7, side)}」`
  ].filter(Boolean)
  const { label } = getDomain(key)
  const rank = ranked.indexOf(career) + 1
  const courses = ids.map(getCourse)
  const total = courses.reduce((s, c) => s + c.hours, 0)

  return lines([
    `選的方向：${career.title}（${label}），適配度在 6 個方向裡${rank === 1 ? '最高' : `排第 ${rank}`}。${career.desc}`,
    `其他方向，由適合到不適合：${ranked.filter((c) => c !== career).map((c) => c.title).join('、')}`,
    `測驗的結論：「${career.personality.title}」。${career.personality.subtitle}`,
    '',
    '8 題的答案：',
    ...quizQuestions.map((q, i) => `${i + 1}. ${q.title} 答：${answerOf(i, answers[i])}`),
    `替這個方向加分的答案，由多到少：${all(career.reasons)}`,
    `這個方向比較用不到的答案：${all(unrelated)}`,
    `這個方向每天都會用到的能力：${strengths(career.scores)}`,
    '',
    `讀者在${spaced(label)}的程度：${userLevels[level].label}，${userLevels[level].desc}`,
    `讀者${pace(hours)}`,
    courses.length
      ? `學習路徑共 ${courses.length} 門課、${total} 小時，約 ${weeksFor(total, hours)} 週，照學習順序：`
      : '學習路徑：適合這個程度的課都已經擁有了，steps 留空',
    ...courses.map((c) => `- （id ${c.id}）「${c.title}」：${c.level}，${c.hours} 小時，約 ${weeksFor(c.hours, hours)} 週。`
      + `學完能：${c.outcomes.slice(0, 2).join('；')}。作品：${c.work}。適合：${c.suits.join('；')}。開始前要會：${c.ready}。先修課：${c.requires.length ? names(c.requires.map(getCourse)) : '不需要'}`)
  ])
}

const PREREQ = { owned: '已經擁有', known: '已經會了', assumed: '照程度推測會了', missing: '還沒學過' }

/** 某一門課的適配度是怎麼來的；沒有選課條件、算不出分數時是 null */
export function courseFacts({ id, user }) {
  const course = getCourse(id)
  const fit = fitOf(course, user)
  if (!fit) return null
  const { key: path, label } = getDomain(course.category)
  /* 「約 +20 分」說的是上完之後的能力，AI 會誤會成適配度加分；「比你的程度難」會被寫成你比課程難，換個說法 */
  const reason = (c) => `${c.label}，${c.text.replace(/，約 \+\d+ 分$/, '').replace('比你現在的程度難一些', '這門課對你來說有點難').replace('比你現在的程度難很多', '這門課對你來說太難了').replace(/^對你/, '這門課$&')}`
  const reasons = (ok) => all(fit.criteria.filter((c) => c.ok === ok).map(reason))

  return lines([
    `課程「${course.title}」：${label}的${course.level}課，${course.hours} 小時、${course.lessonCount} 章，每章約 ${course.lessonMinutes} 分鐘，實作占 ${course.practice}%。${course.description}`,
    `會碰到：${course.covers}`,
    `學完能：${course.outcomes.join('；')}`,
    `作品：${course.work}`,
    `適合：${course.suits.join('；')}`,
    `不適合：${all(course.notFor.map(({ who, instead }) => `${who}（更適合的是「${getCourse(instead).title}」）`))}`,
    `開始前要會：${course.ready}`,
    `要準備：${course.tools}`,
    '第 1 章可以免費試看',
    `先修課：${all(prereqStatus(course, user).map((p) => `「${p.course.title}」${PREREQ[p.status]}`), '不需要')}`,
    fit.missing.length > 0 && `上這門以前${before(course, user)}；今天就能開始的是「${pathTo(course, user)[0].title}」`,
    '',
    `讀者的選課條件：${describePrefs(user.prefs).join('、')}`,
    user.prefs.hours && `讀者${pace(user.prefs.hours)}`,
    `適配度的結論是「${fit.verdict.label}」。符合的條件：${reasons(true)}`,
    `不符合的條件：${reasons(false)}`,
    `從程度和上過的課推算，讀者在${spaced(label)}的能力：${user.dimensionsOf(path).map((d) => `「${d.label}」${standing(d)}`).join('；')}`,
    `讀者手上的課：${all(user.enrolled.map((c) => `「${c.title}」完成 ${c.progress}%`))}`,
    `讀者說已經會的課：${user.known.length ? names(user.known.map(getCourse)) : '沒有'}`
  ])
}

/** 要補這一項能力，接著上哪一門：在補得夠多的課裡，挑前面要先上的課最少的；一樣快就看誰補得多 */
function nextCourse(path, { key }, user) {
  const list = getCoursesForGap(path, { enrolled: user.enrolled, user, skillKey: key, count: Infinity })
    .map(({ course, gains }) => ({ course, gain: gains.find((g) => g.id === `${path}.${key}`).gain, first: pathTo(course, user) }))
    /* 學 React 的人不用再學 Vue，先修裡有 Vue 的課也一樣；有經驗的人不用再上基礎課 */
    .filter(({ course, first }) => ![course, ...first].some((c) => chosenInstead(c, user)) && levelFor(course, user) - levelRank(course.level) < 2)
  const most = Math.max(...list.map((x) => x.gain))
  return list.filter((x) => x.gain >= most / 2).sort((x, y) => x.first.length - y.first.length || y.gain - x.gain)[0]
}

/** 一個領域裡差距最大的能力，以及怎麼補；全部達標時是 null */
export function gapFacts({ path, hours, user }) {
  const dimensions = user.dimensionsOf(path)
  const gaps = getTopGaps(dimensions)
  if (!gaps.length) return null
  const { enrolled } = user
  const reached = dimensions.filter((d) => !d.gap).length
  const [done, waiting] = ['completed', 'not-started'].map((status) => enrolled.filter((c) => c.status === status))
  const owned = (list) => (list.length ? `${list.length} 門，${names(list)}` : '沒有')
  const helpful = new Map(gaps.map((g) => [g.key, getHelpfulCourses(path, g.key, enrolled)]))
  const active = [...new Set([...helpful.values()].flat())]
  const waysTo = (g) => {
    const next = nextCourse(path, g, user), much = next && covers(next.gain, g.gap)
    return [
      ...helpful.get(g.key).map((c) => `正在上的「${c.title}」${covers(getEstimatedGain(c, path, g.key, g.base), g.gap)}`),
      next ? [`${much === LITTLE ? '沒有專門補這一項的課，比較接近' : '最適合接著上'}的是${next.course.level}課「${next.course.title}」，${much}`, before(next.course, user)].filter(Boolean).join('，')
        : '沒有其他課可以再補這一項'
    ]
  }

  return lines([
    `領域：${getDomain(path).label}。${dimensions.length} 項能力裡${reached ? `有 ${reached} 項達標` : '還沒有任何一項達標'}`,
    `讀者${pace(hours)}`,
    `正在上的課：${all(active.map((c) => `「${c.title}」完成 ${c.progress}%，還剩 ${duration(c.hoursLeft)}、約 ${weeksFor(c.hoursLeft, hours)} 週`))}`,
    '',
    `差距最大的 ${gaps.length} 項能力：`,
    ...gaps.map((g) => `（key ${g.key}）「${g.label}」：${standing(g)}。${waysTo(g).map((way) => `${way}。`).join('')}`),
    '',
    '還沒擁有、最能補強的課，由最適合的開始：',
    ...getCoursesForGap(path, { enrolled, user }).map(({ course, gains }) => `- 「${course.title}」：${course.level}，${course.hours} 小時，約 ${weeksFor(course.hours, hours)} 週。`
      + [`補強${gains.slice(0, 3).map((g) => `「${g.label}」`).join('、')}`, before(course, user)].filter(Boolean).join('，')),
    `已經上完的課：${owned(done)}`,
    `已經擁有、還沒開始的課：${owned(waiting)}`
  ])
}

/** gaps 的順序，用來確認 AI 沒有漏掉或多寫 */
export const gapKeys = ({ path, user }) => getTopGaps(user.dimensionsOf(path)).map((g) => g.key)

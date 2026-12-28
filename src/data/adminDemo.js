/**
 * 示範後台的資料，全部是編的。時間都從「現在」往回推，任何時候打開看起來都是最近的事。
 * 畫面上的統計由這裡算出來（utils/adminDemo.js），改了名單或留言，數字會跟著變。
 */

/** 會員：[代號, 暱稱, 幾天前加入, 幾小時前上線, 加入的課程, 其他]；Email 是 <代號>@example.com */
export const people = [
  ['you', '示範管理員', 96, 0, [5, 12], { admin: true }],
  ['fu', '小編阿福', 90, 0.3, [70, 81], { admin: true }],
  ['momo', 'Momo', 88, 2, [11, 12, 17, 41]],
  ['kuan', '阿寬', 85, 30, [2, 3, 5]],
  ['bean', '豆子', 81, 5, [1, 2, 3, 20]],
  ['americano', '一杯美式', 77, 400, [70, 71]],
  ['weekend', '週末工程師', 74, 20, [43, 44, 46]],
  ['mimi', '米米', 70, 12, [12, 13, 15]],
  ['pomelo', '柚子', 66, 90, [52, 54]],
  ['ruby', 'Ruby', 63, 1, [3, 5, 8, 20]],
  ['taro', '芋圓', 60, 700, [61, 62]],
  ['runner', '跑跑', 57, 48, [2, 3]],
  ['seaweed', '海苔', 55, 8, [12, 16, 18]],
  ['leo', 'Leo', 52, 26, [43, 47]],
  ['latte', '拿鐵不加糖', 50, 130, [11, 12]],
  ['tree', '小樹', 47, 300, [52]],
  ['nina', 'Nina', 44, 3, [12, 14, 41]],
  ['dumpling', '湯圓', 41, 60, [2, 7]],
  ['orange', '橘子', 39, 15, [5, 24]],
  ['nightowl', '夜貓子', 36, 6, [52, 53, 55]],
  ['cocoa', '可可', 34, 210, [62, 63]],
  ['chestnut', '栗子', 32, 500, []],
  ['pony', '小馬', 30, 33, [3, 20]],
  ['mochi', '麻糬', 28, 4, [12, 31]],
  ['ken', 'Ken', 26, 70, [43, 45, 49]],
  ['cookie', '餅乾', 24, 18, [1, 21]],
  ['stone', '石頭', 22, 340, [44]],
  ['joyce', 'Joyce', 20, 11, [81, 82]],
  ['pudding', '布丁', 17, 28, [2, 12]],
  ['peanut', '花生', 13.2, 50, [52]],
  ['vivi', 'Vivi', 11.4, 9, [12, 14]],
  ['fuzzy', '毛毛', 11.1, 240, [1]],
  ['eric', 'Eric', 10.3, 13, [3, 5]],
  ['sandy', 'Sandy', 8.6, 2, [11, 12]],
  ['bear', '小熊', 8.2, 100, []],
  ['deals', '序號便宜賣', 7.5, 160, [12], { suspended: 6 }],
  ['whale', '鯨魚', 6.7, 7, [2]],
  ['sesame', '芝麻', 6.4, 31, [70]],
  ['ray', 'Ray', 6.1, 55, [5, 43]],
  ['lemon', '檸檬', 5.3, 22, [12]],
  ['popsicle', '雪糕', 3.8, 10, [52, 54]],
  ['tofu', '豆花', 3.2, 40, [1, 2]],
  ['luna', 'Luna', 2.5, 5, [12, 17]],
  ['owl', '貓頭鷹', 1.8, 13, [3]],
  ['easymoney', '在家輕鬆賺', 1.5, 0.8, [2, 3, 5, 12]],
  ['jelly', '果凍', 1.2, 4, [2]],
  ['kiwi', '奇異果', 0.35, 0.5, [12]],
  ['sunny', 'Sunny', 0.1, 0.4, []]
]

const ad = '【徵】在家打字，日領 3000，時間自由，想了解的私訊我'

/**
 * 留言：kind 提問 questions、回覆 replies、評價 reviews；by 誰寫的，hours 幾小時前。
 * to 是回覆的問題（可以是課程內建的示範問題）；deleted 是幾分鐘前被另一位管理員刪掉。
 */
export const posts = [
  { id: 'q1', kind: 'questions', by: 'jelly', course: 2, lesson: 10, hours: 4.5, text: 'reduce 的第二個參數什麼時候可以不寫？我拿來加總購物車，陣列是空的時候就報錯了。' },
  { id: 'r1', kind: 'replies', by: 'ruby', to: 'q1', course: 2, hours: 2, text: '空陣列又沒有給初始值就會報錯，習慣上都寫 0 比較安全。' },
  { id: 'r2', kind: 'replies', by: 'easymoney', to: 'q1', course: 2, hours: 1.4, text: '想兼職的看這裡，在家打字日領 3000' },
  { id: 'q2', kind: 'questions', by: 'easymoney', course: 12, hours: 1.3, text: ad },
  { id: 'q3', kind: 'questions', by: 'easymoney', course: 5, hours: 1.2, text: ad },
  { id: 'q4', kind: 'questions', by: 'easymoney', course: 3, hours: 1.6, deleted: 20, text: ad },
  { id: 'v1', kind: 'reviews', by: 'sandy', course: 11, stars: 5, hours: 3, text: '每一章都有可以直接套用的範例，做完手上就有一份完整的流程圖。' },
  { id: 'r3', kind: 'replies', by: 'mochi', to: 'q5', course: 12, hours: 5, text: '圖示那一側的 padding 少 4 就會剛好。我都做成變體，之後不用每次調。' },
  { id: 'q5', kind: 'questions', by: 'luna', course: 12, lesson: 5, hours: 6, text: '按鈕加上圖示之後，左右的間距看起來不一樣寬，要怎麼讓它視覺上置中？' },
  { id: 'r4', kind: 'replies', by: 'nightowl', to: 'q6', course: 52, hours: 8, text: '通常是空白和 Tab 混在一起。先把那幾行前面的空格全部刪掉重打，就會好了。' },
  { id: 'q6', kind: 'questions', by: 'popsicle', course: 52, lesson: 11, hours: 11, text: 'IndentationError 是什麼意思？我看起來每一行都有對齊。' },
  { id: 'r5', kind: 'replies', by: 'eric', to: 'q7', course: 3, hours: 13.5, text: '用 id 就好。key 只要在同一層裡不重複，而且不會隨順序改變。' },
  { id: 'q7', kind: 'questions', by: 'owl', course: 3, lesson: 4, hours: 14, text: '清單會重新排序的話，key 用 id 就好嗎？還是要加上排序的欄位？' },
  { id: 'v2', kind: 'reviews', by: 'lemon', course: 12, stars: 4, hours: 23, text: 'Auto Layout 那一單元講得很清楚，希望元件變體可以再多一點練習。' },
  { id: 'r6', kind: 'replies', by: 'bean', to: 'q8', course: 2, hours: 26, text: '超過一層我就改回 if 了，之後回來看比較不會罵自己。' },
  { id: 'r7', kind: 'replies', by: 'fu', to: 'q9', course: 70, hours: 28, text: '可以，重點是把取捨講清楚，再讓對方一起決定。' },
  { id: 'q8', kind: 'questions', by: 'whale', course: 2, lesson: 3, hours: 30, text: '三元運算可以一直接下去寫嗎？我寫了三層，自己都看不懂了。' },
  { id: 'q9', kind: 'questions', by: 'sesame', course: 70, lesson: 7, hours: 33, text: '如果是主管提的需求，也可以照這樣拒絕嗎？' },
  { id: 'r8', kind: 'replies', by: 'orange', to: 's5-5', course: 5, hours: 44, text: '可以，createContext 的時候把型別帶進去就好。我是另外包一個 Hook，順便檢查有沒有包在 Provider 裡面。' },
  { id: 'v3', kind: 'reviews', by: 'ray', course: 43, stars: 5, hours: 56, text: '以前只會前端，上完終於知道按下送出之後發生了什麼事。' },
  { id: 'v4', kind: 'reviews', by: 'vivi', course: 14, stars: 5, hours: 75, text: '第一次做易用性測試，原來我以為很清楚的按鈕，五個人有三個找不到。' },
  { id: 'r9', kind: 'replies', by: 'nina', to: 'q10', course: 41, hours: 96, text: '我最後留下問題、兩個關鍵決定和結果，其他放附錄，面試官也比較好問。' },
  { id: 'q10', kind: 'questions', by: 'momo', course: 41, lesson: 8, hours: 100, text: '過程要放多少才不會太長？我現在一件作品就寫了二十頁。' },
  { id: 'v5', kind: 'reviews', by: 'joyce', course: 81, stars: 4, hours: 120, text: '把每週的報表變成自動寄出，光這件事就值得了。' },
  { id: 'q11', kind: 'questions', by: 'deals', course: 12, hours: 165, text: '全站課程序號超便宜，要的加我' },
  { id: 'v6', kind: 'reviews', by: 'weekend', course: 43, stars: 4, hours: 190, text: '' },
  { id: 'r10', kind: 'replies', by: 'ruby', to: 'q12', course: 20, hours: 250, text: '我們統一用 ref，不用每次想，也不會踩到解構之後失去反應的坑。' },
  { id: 'q12', kind: 'questions', by: 'pony', course: 20, lesson: 6, hours: 260, text: 'ref 和 reactive 到底要用哪一個？看到有人說全部用 ref 就好。' }
]

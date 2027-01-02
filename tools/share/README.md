# 分享圖與說明頁的畫面

| 指令 | 產生什麼 | 什麼時候重做 |
|---|---|---|
| `node tools/share/build.mjs` | `public/share.jpg`：貼到 LINE、社群時的預覽圖<br>`docs/images/banner.jpg`：GitHub 說明頁最上面的圖 | 改了標語、Logo 或角色 |
| `node tools/share/screens.mjs [網址]` | `docs/images/` 的六張畫面 | 那幾頁的樣子改了 |
| `node tools/share/demo.mjs [網址]` | `docs/images/demo.gif`：操作動畫 | 同上 |

都需要 Playwright，後兩個還要 ffmpeg。六張畫面裡有一張是 AI 寫的內容，所以預設對著線上網站拍；動畫預設對著本機的 `npx vite preview --port 4173`。

## 分享預覽圖

- **貓夾走了標題的句點。** 名字來自「你好，我吃一點」，藍點就是那一點；首頁標題的句點也是同一顆藍點。
- **淺色底。** Logo 是黑色線稿，放在藍底上會看不清楚。
- **聊天室裡只有 300 像素寬。** 所以只放標語和一隻貓，小字就算看不清楚也不影響意思。有的地方只取中間的正方形，貓的臉和藍點要落在中間。
- **旁邊的標題和說明寫在 `index.html`。** 圖上已經有標語，文字就只說這是什麼、怎麼用。
- **每一頁的預覽都一樣。** 網址裡 `#` 後面的部分不會送到伺服器，聊天室分不出貼的是哪一頁。

改了圖或文字，已經貼過的網址還會顯示舊的預覽，過一陣子才會更新。想馬上看到新的，可以用 LINE 的 [Page Poker](https://poker.line.naver.jp/) 或 Facebook 的[分享偵錯工具](https://developers.facebook.com/tools/debug/)清掉舊的。

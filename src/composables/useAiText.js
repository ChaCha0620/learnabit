import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import { api } from '../utils/api.js'
import { features } from '../utils/features.js'

/* 伺服器最多寫 40 秒 */
const TIMEOUT = 50_000
/* 內容還在變的時候先等一下，停下來才送 */
const SETTLE = 700

/* 伺服器說過這個地區不能用，這次瀏覽就不再出現 AI 的按鈕 */
let closed = false
export const aiOn = () => features.ai && !closed

/** 送出資料之前，寫在按鈕或選項旁邊 */
export const AI_NOTICE = '使用 Google Gemini，限滿 18 歲'

/* 問過的內容 → 回答，換頁回來不用再等；失敗的會拿掉，才能再試一次 */
const asked = new Map()
function ask(kind, key, body) {
  if (!asked.has(key)) {
    asked.set(key, api(`/ai/${kind}`, { method: 'POST', body, timeout: TIMEOUT }).catch((error) => {
      asked.delete(key)
      throw error
    }))
  }
  return asked.get(key)
}

/**
 * 請 AI 把規則算好的結果寫成說明（server/ai/）。分數與推薦都不會變，寫不出來時畫面仍然有規則的文字。
 *
 * payload 是回傳送出內容的函式；內容變了，text 就清掉。auto 會自動寫，否則等使用者按 write()。
 * wanted 是 false 表示使用者說不要，之前寫好的也不會拿出來。
 * 回傳 { on, status, text, error, write }：
 *   on      這一版有開 AI、這個地區能用，使用者也沒說不要
 *   status  idle 還沒寫／writing 正在寫／done 寫好了／failed 失敗，原因在 error（ApiError）
 *   text    寫好的內容，欄位見 server/ai/tasks.js
 */
export function useAiText(kind, payload, { auto = false, wanted = true } = {}) {
  const status = ref('idle')
  const text = shallowRef(null)
  const error = shallowRef(null)
  const on = wanted && aiOn()
  const key = computed(() => (on ? `${kind} ${JSON.stringify(payload())}` : ''))
  let timer = 0

  async function write() {
    clearTimeout(timer)
    const mine = key.value
    status.value = 'writing'
    error.value = null
    try {
      const answer = await ask(kind, mine, payload())
      if (key.value === mine) [status.value, text.value] = ['done', answer]
    } catch (reason) {
      if (reason.code === 'ai_region') closed = true
      if (key.value === mine) [status.value, error.value] = ['failed', reason]
    }
  }

  watch(key, (now, before) => {
    clearTimeout(timer)
    text.value = null
    error.value = null
    status.value = 'idle'
    if (!now) return
    if (asked.has(now)) write()
    else if (auto) {
      status.value = 'writing'
      timer = setTimeout(write, before ? SETTLE : 0)
    }
  }, { immediate: true })
  onBeforeUnmount(() => clearTimeout(timer))

  return reactive({ on, status, text, error, write })
}

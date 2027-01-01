import { z } from 'zod'

/* Gemini 相容 OpenAI 格式的入口，很多家 AI 都收同一種格式  https://aistudio.google.com/docs/openai */
const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/openai'
/* 免費版常要排隊：不是幾秒就寫好，就是等上半分鐘。過了這麼久，就請下一個模型也開始寫 */
const PATIENCE = 6_000
/* 回答「現在太忙」的，過這麼久再問一次 */
const REST = 3_000

/*
 * 免費版不能提供給這些地方的人用（2026 年 12 月查的；改成付費版時，只剩最後一行要擋）：
 *   歐洲經濟區、瑞士與英國  https://aistudio.google.com/docs/terms
 *   Google 還沒有開放的地方  https://aistudio.google.com/docs/available-regions
 */
const CLOSED = new Set((
  'AT BE BG CY CZ DE DK EE ES FI FR GR HR HU IE IS IT LI LT LU LV MT NL NO PL PT RO SE SI SK CH GB AX GF GP MF MQ RE YT '
  + 'AF BY CN CU HK IR KP MM MO PF RU SJ SX'
).split(' '))

/** 用 Gemini 寫說明。寫出來的內容還要經過 check.js；換成其他 AI 時，只要重寫這個檔案 */
export function createWriter({ apiKey, baseURL = BASE_URL, models, patience = PATIENCE, rest = REST }) {
  async function ask(model, request, signal) {
    const response = await fetch(`${baseURL}/chat/completions`, {
      method: 'POST', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model, ...request })
    })
    const data = await response.json().catch(() => null)
    if (response.ok && data) return data
    /* 錯誤會包在陣列裡；每分鐘和每天的額度都是 429，從 quotaId 才分得出來 */
    const { message = '', details = [] } = [data].flat()[0]?.error ?? {}
    const limits = details.flatMap((d) => d.violations ?? []).map((v) => `${v.quotaId}=${v.quotaValue}`)
    throw Object.assign(new Error(limits.join('、') || message), { status: response.status, quota: limits.some((limit) => limit.includes('PerDay')) })
  }

  return {
    model: models.join(' '),
    /** 能不能提供給這個國家或地區的人用；country 是 ISO 3166 的兩碼，查不到時是空字串 */
    servesIn: (country) => Boolean(country) && !CLOSED.has(country),
    /**
     * 回傳符合 schema 的資料；寫到一半或格式不對時是 null。
     * 每個模型都不行時丟出錯誤，quota 表示今天的額度全用完了
     */
    async write({ system, message, schema, signal }) {
      const request = {
        messages: [{ role: 'system', content: system }, { role: 'user', content: message }],
        response_format: { type: 'json_schema', json_schema: { name: 'answer', schema: z.toJSONSchema(schema) } },
        /* 思考也算在輸出裡，上限太低會寫到一半 */
        reasoning_effort: 'low', max_tokens: 8000
      }
      return firstOf(models, { patience, rest }, async (model, stop) => {
        try {
          const { choices: [{ message: answer, finish_reason: reason }], usage } = await ask(model, request, AbortSignal.any([signal, stop]))
          console.info(`AI 用量：${model} 讀 ${usage?.prompt_tokens}、全部 ${usage?.total_tokens} tokens（${reason}）`)
          return reason === 'stop' ? parse(answer.content, schema) : null
        } catch (error) {
          if (!stop.aborted) console.warn(`${model} 沒有寫`, error.status ?? '', error.name, error.message)
          throw error
        }
      })
    }
  }
}

/**
 * 照順序請模型寫，誰先寫好就用誰的。前一個失敗，或等了 patience 還沒寫好，下一個就開始；
 * 太忙的（503）排到最後面，過 rest 再試一次。
 */
function firstOf(models, { patience, rest }, run) {
  const queue = models.map((model) => ({ model, wait: 0 }))
  const failures = []
  const stop = new AbortController()
  let running = 0
  let timer
  return new Promise((resolve, reject) => {
    const next = () => {
      const { model, wait } = queue.shift()
      running++
      if (queue.length) timer = setTimeout(next, patience)
      run(model, stop.signal).then(resolve, (error) => {
        running--
        failures.push(error)
        if (error.status === 503 && !wait) queue.push({ model, wait: rest })
        clearTimeout(timer)
        if (queue.length) timer = setTimeout(next, queue[0].wait)
        else if (!running) reject(failures.find((e) => !e.quota) ?? failures[0])
      })
    }
    next()
  }).finally(() => {
    clearTimeout(timer)
    stop.abort()
  })
}

function parse(text, schema) {
  try {
    return schema.parse(JSON.parse(text))
  } catch {
    return null
  }
}

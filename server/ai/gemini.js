import { z } from 'zod'

const HOST = 'https://generativelanguage.googleapis.com'
const TIMEOUT = 25_000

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
export function createWriter({ apiKey, baseURL = HOST, models }) {
  async function ask(model, body, signal) {
    const response = await fetch(`${baseURL}/v1/interactions`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT)]),
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({ model, ...body })
    })
    const data = await response.json().catch(() => null)
    if (response.ok && data) return data
    const { code = '', message = '' } = data?.error ?? {}
    throw Object.assign(new Error(`${code} ${message}`.trim()), { status: response.status, quota: code === 'quota_exceeded' })
  }

  return {
    model: models.join(' '),
    /** 能不能提供給這個國家或地區的人用；country 是 ISO 3166 的兩碼，查不到時是空字串 */
    servesIn: (country) => Boolean(country) && !CLOSED.has(country),
    /**
     * 回傳符合 schema 的資料；寫到一半或格式不對時是 null。
     * 模型照順序試，前面的額度用完或太忙就換下一個；都不行時丟出錯誤，quota 表示今天的額度全用完了
     */
    async write({ system, message, schema, signal }) {
      const failures = []
      for (const model of models) {
        try {
          const { status, steps, usage = {} } = await ask(model, {
            system_instruction: system, input: message,
            response_format: { type: 'text', mime_type: 'application/json', schema: z.toJSONSchema(schema) },
            /* 思考也算在輸出裡，上限太低會寫到一半；store 關掉，這次的問答就不會存在專案裡供之後查詢 */
            generation_config: { thinking_level: 'low', max_output_tokens: 8000 }, store: false
          }, signal)
          console.info(`AI 用量：${model} 讀 ${usage.total_input_tokens}、想 ${usage.total_thought_tokens}、寫 ${usage.total_output_tokens} tokens（${status}）`)
          return status === 'completed' ? parse(steps, schema) : null
        } catch (error) {
          console.warn(`${model} 沒有寫`, error.status ?? '', error.name, error.message)
          failures.push(error)
        }
      }
      throw failures.find((error) => !error.quota) ?? failures[0]
    }
  }
}

/* 回答分成幾步，思考的過程不是文章 */
function parse(steps, schema) {
  const text = steps.filter((s) => s.type === 'model_output').flatMap((s) => s.content).map((c) => c.text ?? '').join('')
  try {
    return schema.parse(JSON.parse(text))
  } catch {
    return null
  }
}

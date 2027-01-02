import { featuresOf } from './features.js'

const number = (value, fallback) => (Number(value) > 0 ? Number(value) : fallback)

/** 網站自己的網址，重設密碼的信和分享預覽都用它。信裡的連結一定要指向自己的網站，不能相信請求帶來的 Host */
export function siteUrl(env) {
  const vercel = env.VERCEL_ENV === 'production' ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_URL
  return (env.SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '')
}

/* Google 把應用程式密碼顯示成四組字，複製時會帶到空格，留著就登入不了 */
const GMAIL = 'smtp.gmail.com'
function mailOf(env) {
  const host = env.SMTP_HOST || GMAIL
  const user = env.SMTP_USER.trim()
  const pass = host === GMAIL ? env.SMTP_PASS.replace(/\s/g, '') : env.SMTP_PASS
  return { host, port: number(env.SMTP_PORT, 465), user, pass, from: env.MAIL_FROM || `學易點 <${user}>` }
}

/** 後端設定，全部來自環境變數；每一項的說明在 docs/系統架構.md */
export function readConfig(env = process.env) {
  const features = featuresOf(env)
  return {
    features,
    databaseUrl: env.DATABASE_URL || '',
    siteUrl: siteUrl(env),
    /* 只有 Vercel 會覆寫這些標頭，其他地方誰都能偽造 */
    trustProxy: Boolean(env.VERCEL),
    mail: features.mail && mailOf(env),
    ai: features.ai && {
      apiKey: env.GEMINI_API_KEY.trim(),
      /* 太慢、太忙或額度用完就換下一個：寫得最好的、最快的、備用的。各自的速度與額度見 docs/系統架構.md */
      models: (env.AI_MODEL || 'gemini-helium,gemini-3.5-flash-lite,gemini-3.6-flash').split(',').map((name) => name.trim()).filter(Boolean),
      /* 全站一天最多請 AI 寫幾次，額度才不會被少數人用光；寫過的內容會存起來，不會再算一次 */
      dailyLimit: number(env.AI_DAILY_LIMIT, 200)
    }
  }
}

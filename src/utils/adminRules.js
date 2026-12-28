/** 管理後台的規則，前端、後端與示範資料共用 */
export const PAGE_SIZE = 20

/** 三種留言；鍵和資料表的名稱相同 */
export const postKinds = { questions: '提問', replies: '回覆', reviews: '評價' }

/** 刪除之後幾分鐘內可以復原 */
export const UNDO_MINUTES = 60

/** 會員現在能做哪些改動；管理員要先取消，才能停權 */
export const canPromote = (member) => !member.admin && !member.suspendedAt
export const canSuspend = (member) => !member.admin && !member.suspendedAt

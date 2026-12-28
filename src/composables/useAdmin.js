import { inject, provide } from 'vue'
import { useBusy } from './useBusy.js'
import { useToast } from './useToast.js'

/*
 * 管理後台與示範後台是同樣的畫面，只差資料從哪裡來，由最外層的 pages/Admin.vue 決定：
 *   demo      是不是示範後台
 *   pages     三頁的路由名稱 { overview, posts, members }
 *   me        自己的會員 id（ref）
 *   version   改過幾次（ref）；畫面看著它，一有改動就重讀
 *   overview()  posts(條件)  members(條件)  member(id)  change(id, { admin 或 suspended })  remove(留言)  restore(留言)
 * remove 回傳可以復原的函式。資料長什麼樣子見 server/admin.js。
 */
const KEY = Symbol('admin')
export const provideAdmin = (admin) => provide(KEY, admin)
export const useAdmin = () => inject(KEY)

/** 做一件事並告訴使用者；work 回傳復原的方法時，提示上會有「復原」 */
export function useAct() {
  const { busy, run } = useBusy()
  const { toast } = useToast()
  async function act(work, message) {
    let undo
    if (await run(async () => { undo = await work() })) toast(message, undo && { action: '復原', onAction: () => act(undo, '已復原') })
  }
  return { busy, act }
}

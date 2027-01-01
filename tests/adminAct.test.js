import { beforeEach, expect, it } from 'vitest'
import { useAct } from '../src/composables/useAdmin.js'
import { useToast } from '../src/composables/useToast.js'

/* 後台的動作與提示：做完說一聲，能復原的附上「復原」 */
const { toasts, dismiss } = useToast()
const shown = () => toasts.value.map((t) => [t.message, t.action])
/* 後端改完會回傳資料，復原也是 */
const suspend = async () => async () => ({ id: 'ken' })

beforeEach(() => toasts.value.forEach((t) => dismiss(t.id)))

it('同一位會員停權再解除，只留最新的提示；另一位會員的不受影響', async () => {
  const { act } = useAct()
  await act(suspend, '「Ken」已停權', 'ken')
  await act(suspend, '「Ruby」已停權', 'ruby')
  await act(suspend, '已解除「Ken」的停權', 'ken')
  expect(shown()).toEqual([['「Ruby」已停權', '復原'], ['已解除「Ken」的停權', '復原']])
})

it('復原之後只說「已復原」，不會再出現一個按了沒用的「復原」', async () => {
  const { act } = useAct()
  await act(suspend, '「Ken」已停權', 'ken')
  await toasts.value[0].onAction()
  expect(shown()).toEqual([['已復原', '']])
})

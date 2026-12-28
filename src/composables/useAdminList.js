import { computed, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAdmin } from './useAdmin.js'

/**
 * 後台的列表。條件都寫在網址，所以能分享、能按上一頁，重新整理也還在：
 *   show 分類（kinds 的其中一種）　q 搜尋　page 頁碼　其餘由各頁自己加
 * 條件一改、或刪除與復原之後就重讀；重讀時原本的內容先留著，連續改很多次時只用最後一次的結果。
 */
export function useAdminList(read, kinds) {
  const route = useRoute()
  const router = useRouter()
  const { name } = route
  const query = shallowRef(route.query)
  /* 離開這一頁時網址先變，畫面還在播換頁動畫 */
  watch(() => route.query, (now) => { if (route.name === name) query.value = now })
  const text = (key) => String(query.value[key] || '')

  const data = shallowRef(null)
  const trouble = ref('')
  const busy = ref(false)
  let turn = 0
  async function load() {
    const mine = ++turn
    busy.value = true
    try {
      const reply = await read(list)
      if (mine !== turn) return
      data.value = reply
      trouble.value = ''
    } catch (error) {
      if (mine === turn) trouble.value = error.message
    }
    if (mine === turn) busy.value = false
  }

  /* 打字時不留下一長串上一頁的紀錄 */
  const go = (patch, { typing = false } = {}) => router[typing ? 'replace' : 'push']({
    name, query: Object.fromEntries(Object.entries({ ...query.value, page: undefined, ...patch }).filter(([, value]) => value))
  })

  const list = reactive({
    data, trouble, busy, load, go, text,
    show: computed(() => kinds.find((k) => k.key === text('show'))?.key ?? kinds[0].key),
    q: computed(() => text('q')),
    page: computed(() => text('page'))
  })
  watch([query, useAdmin().version], load, { immediate: true })
  return list
}

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import AdminWait from './AdminWait.vue'
import CatArt from '../common/CatArt.vue'
import Pagination from '../search/Pagination.vue'
import { PAGE_SIZE } from '../../utils/adminRules.js'
import { scrollWay } from '../../utils/motion.js'

/**
 * 後台列表頁的共同部分：標題、搜尋、分類、分頁，以及讀取中、讀不到、沒有內容時的樣子。
 *   controls 搜尋列右邊　note 分類下面（例如「只看某個人」）　default 這一頁的內容
 */
const props = defineProps({
  title: { type: String, required: true },
  desc: { type: String, required: true },
  search: { type: String, required: true },
  kinds: { type: Array, required: true }, // [{ key, label, empty }]
  list: { type: Object, required: true } // useAdminList 的結果
})

/* 停下來才搜尋；按上一頁換了條件，輸入框也跟著變 */
const word = ref(props.list.q)
let wait
const searchNow = () => { clearTimeout(wait); if (word.value.trim() !== props.list.q) props.list.go({ q: word.value.trim() }, { typing: true }) }
watch(word, () => { clearTimeout(wait); wait = setTimeout(searchNow, 350) })
watch(() => props.list.q, (q) => { if (word.value.trim() !== q) word.value = q })
onBeforeUnmount(() => clearTimeout(wait))

const kind = computed(() => props.kinds.find((k) => k.key === props.list.show))
const pages = computed(() => Math.max(1, Math.ceil(props.list.data.counts[props.list.show] / PAGE_SIZE)))
const top = ref(null)
function turnTo(page) {
  props.list.go({ page: page > 1 ? page : undefined })
  top.value.scrollIntoView({ behavior: scrollWay() })
}
</script>

<template>
  <div class="grid grid-cols-1 gap-5">
    <header>
      <h1 class="page-title">{{ title }}</h1>
      <p class="page-desc">{{ desc }}</p>
    </header>

    <div ref="top" class="grid gap-3">
      <div class="flex flex-col gap-3 sm:flex-row">
        <form role="search" class="relative flex-1" @submit.prevent="searchNow">
          <AppIcon name="magnifying-glass" class="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[19px] text-mute" />
          <input v-model="word" type="search" :placeholder="search" :aria-label="search" maxlength="100" enterkeyhint="search" class="field pl-12!" />
        </form>
        <slot name="controls" />
      </div>
      <div role="group" aria-label="分類" class="flex flex-wrap gap-2">
        <button v-for="k in kinds" :key="k.key" type="button" class="chip" :aria-pressed="k.key === list.show" @click="list.go({ show: k.key === kinds[0].key ? undefined : k.key })">
          {{ k.label }}<span v-if="list.data" class="font-normal tabular-nums opacity-75">{{ list.data.counts[k.key] }}</span>
        </button>
      </div>
      <slot name="note" />
    </div>

    <AdminWait v-if="!list.data || list.trouble" :trouble="list.trouble" @retry="list.load" />
    <div v-else class="transition-opacity duration-200" :class="list.busy && 'opacity-60'" :aria-busy="list.busy">
      <slot v-if="list.data.items.length" />
      <section v-else class="panel pb-12! text-center">
        <CatArt :pose="list.q ? 'huh' : 'flat'" :say="list.q ? '蛤？' : ''" class="mx-auto mb-3 w-[210px]" />
        <p class="font-display text-[20px] text-ink">{{ list.q ? `找不到「${list.q}」` : kind.empty }}</p>
        <button v-if="list.q" type="button" class="btn btn-ghost mt-5" @click="list.go({ q: undefined })">清除搜尋</button>
      </section>
      <Pagination v-if="pages > 1" class="mt-6" :current-page="list.data.page" :total-pages="pages" @update:current-page="turnTo" />
    </div>
  </div>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

/** 側欄裡的選單；較窄的螢幕變成內容上方橫向捲動的一列。items：[{ label, icon, route }] */
defineProps({
  label: { type: String, required: true },
  items: { type: Array, required: true }
})
const route = useRoute()

/* 橫向捲動時，讓目前這一項保持在看得到的位置 */
const nav = ref(null)
watch(() => route.name, async () => {
  await nextTick()
  nav.value?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
}, { immediate: true })
</script>

<template>
  <nav ref="nav" :aria-label="label" class="flex gap-2 overflow-x-auto [scrollbar-width:none] max-lg:-mx-4 max-lg:px-4 max-lg:pb-2 md:max-lg:-mx-6 md:max-lg:px-6 lg:mt-3 lg:flex-col lg:gap-1">
    <router-link v-for="item in items" :key="item.route" :to="{ name: item.route }" :aria-current="route.name === item.route ? 'page' : undefined"
      class="flex min-h-11 shrink-0 items-center gap-3 rounded-full px-4 font-display text-[15px] transition-colors duration-150 max-lg:gap-2 max-lg:shadow-sm lg:min-h-12 lg:rounded-[16px]"
      :class="route.name === item.route ? 'bg-ink text-white lg:bg-page lg:text-ink' : 'bg-white text-body hover:text-ink lg:hover:bg-page'">
      <AppIcon :name="item.icon" class="text-[22px] max-lg:text-[18px]" :class="route.name === item.route && 'lg:text-brand'" />{{ item.label }}
      <span v-if="route.name === item.route" class="ml-auto size-2 rounded-full bg-brand max-lg:hidden"></span>
    </router-link>
  </nav>
</template>

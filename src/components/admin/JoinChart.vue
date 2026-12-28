<script setup>
import { computed, ref } from 'vue'

/** 最近兩週每天多了幾位會員；滑過、點一下，或用左右鍵看某一天 */
const props = defineProps({ days: { type: Array, required: true } }) // [{ day: '2026-12-28', joined }]

/* 人還很少的時候，多一個人不要就頂到最高 */
const top = computed(() => Math.max(4, ...props.days.map((d) => d.joined)))
const bars = computed(() => props.days.map(({ day, joined }) => {
  const date = new Date(`${day}T00:00`)
  return { joined, short: `${date.getMonth() + 1}/${date.getDate()}`, weekday: '日一二三四五六'[date.getDay()], height: (joined / top.value) * 100 }
}))

const active = ref(-1)
const last = computed(() => bars.value.length - 1)
const move = (step) => { active.value = active.value < 0 ? last.value : Math.min(last.value, Math.max(0, active.value + step)) }
</script>

<template>
  <figure tabindex="0" aria-label="最近 14 天加入的會員，用左右鍵看每一天" class="relative rounded-lg" @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)" @blur="active = -1" @pointerleave="active = -1">
    <ol class="flex h-16 items-end border-b border-line-strong">
      <li v-for="(b, i) in bars" :key="b.short" class="flex h-full flex-1 items-end justify-center" @pointerenter="active = i" @click="active = i">
        <span class="bar" :class="active === i ? 'bg-brand-deep' : 'bg-brand'" :style="{ height: b.height + '%', animationDelay: i * 24 + 'ms' }"></span>
        <span class="sr-only">{{ b.short }} 加入 {{ b.joined }} 人</span>
      </li>
    </ol>
    <figcaption class="mt-1.5 flex justify-between text-[12px] tabular-nums text-mute" aria-hidden="true"><span>{{ bars[0].short }}</span><span>今天</span></figcaption>
    <p v-if="active >= 0" aria-live="polite" class="tip" :style="{ '--at': ((active + 0.5) / bars.length) * 100 + '%' }"><b class="font-display text-[15px] font-normal text-white">{{ bars[active].joined }} 人</b>{{ active === last ? '今天' : `${bars[active].short}（${bars[active].weekday}）` }}</p>
  </figure>
</template>

<style scoped>
.bar { width: min(64%, 18px); border-radius: 4px 4px 0 0; transform-origin: bottom; transition: background-color 0.15s; animation: rise 0.6s var(--ease-out) backwards; }
@keyframes rise { from { transform: scaleY(0); } }
.tip { pointer-events: none; position: absolute; bottom: calc(100% + 6px); left: clamp(56px, var(--at), calc(100% - 56px)); display: flex; align-items: baseline; gap: 6px; border-radius: 10px; background: var(--color-ink); padding: 6px 12px; font-size: 13px; white-space: nowrap; color: rgb(255 255 255 / 0.8); transform: translateX(-50%); }
</style>

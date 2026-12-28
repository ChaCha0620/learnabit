<script setup>
/** 總覽上的一個數字；標題可以點進對應的那一頁，預設的 slot 是數字下面的說明，chart 是旁邊的小圖 */
defineProps({
  icon: { type: String, required: true },
  label: { type: String, required: true },
  value: { type: Number, required: true },
  unit: { type: String, required: true },
  to: { type: Object, required: true }
})
</script>

<template>
  <section class="panel p-5! md:p-6!">
    <h2 class="font-sans">
      <router-link :to="to" class="group -my-1.5 flex min-h-11 items-center gap-2 text-[15px] font-semibold text-body transition-colors hover:text-ink">
        <AppIcon :name="icon" class="text-[22px] text-brand" />{{ label }}
        <AppIcon name="arrow-right" class="ml-auto text-[15px] text-mute transition-transform duration-300 ease-(--ease-out) group-hover:translate-x-1 group-hover:text-ink" />
      </router-link>
    </h2>
    <div class="mt-1 flex flex-wrap items-start gap-x-8 gap-y-5">
      <div>
        <p class="font-display leading-none text-ink"><span class="text-[46px]">{{ value.toLocaleString('en-US') }}</span><span class="ml-1.5 text-[16px]">{{ unit }}</span></p>
        <p class="mt-3 text-[15px] text-body *:font-semibold *:text-ink"><slot /></p>
      </div>
      <slot name="chart" />
    </div>
  </section>
</template>

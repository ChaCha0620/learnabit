<script setup>
import AiWriting from '../common/AiWriting.vue'

/** 內容還沒來之前：幾條線先佔好位置；讀不到就說明原因，可以再試一次 */
defineProps({ trouble: { type: String, default: '' } })
const emit = defineEmits(['retry'])
</script>

<template>
  <section v-if="trouble" role="alert" class="panel text-center">
    <p class="text-[16px] text-ink">{{ trouble }}</p>
    <button type="button" class="btn btn-ghost mt-5" @click="emit('retry')">再試一次</button>
  </section>
  <section v-else class="panel">
    <span role="status" class="sr-only">正在讀取</span>
    <AiWriting :lines="6" />
  </section>
</template>

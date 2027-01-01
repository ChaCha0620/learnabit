<script setup>
import { computed } from 'vue'
import { courses } from '../../data/courses.js'
import { keepUnits } from '../../utils/format.js'

/** 一段說明文字，提到的課可以直接點過去 */
const props = defineProps({
  text: { type: String, required: true },
  /* 正在看的課，不用連到自己 */
  here: { type: Number, default: null }
})

const byTitle = new Map(courses.map((c) => [c.title, c.id]))
/* 照「」切開：名稱落在單數的位置 */
const parts = computed(() => props.text.split(/(?<=「)([^「」]+)(?=」)/).map((text, i) => {
  const id = i % 2 ? byTitle.get(text) : null
  return { id: id === props.here ? null : id, text: keepUnits(text) }
}))
</script>

<template>
  <template v-for="(p, i) in parts" :key="i"><router-link v-if="p.id" :to="{ name: 'courseDetail', params: { id: p.id } }" class="text-brand-deep underline underline-offset-4">{{ p.text }}</router-link><template v-else>{{ p.text }}</template></template>
</template>

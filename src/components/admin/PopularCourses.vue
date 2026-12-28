<script setup>
import { computed } from 'vue'
import CourseArt from '../common/CourseArt.vue'
import { getCourse } from '../../data/courses.js'

/** 熱門課程：長條是加入的人數，滑過去看占全部會員的幾成 */
const props = defineProps({
  courses: { type: Array, required: true }, // [{ id, members }]，由多到少
  total: { type: Number, required: true }
})
const rows = computed(() => props.courses.map(({ id, members }) => ({
  course: getCourse(id), members, length: members / props.courses[0].members, share: Math.round((members / props.total) * 100)
})))
</script>

<template>
  <ol class="-mx-2 grid gap-0.5">
    <li v-for="(r, i) in rows" :key="r.course.id">
      <router-link :to="{ name: 'courseDetail', params: { id: r.course.id } }" class="group flex items-center gap-4 rounded-[16px] p-2 transition-colors hover:bg-page focus-visible:bg-page">
        <CourseArt :course="r.course" kind="thumb" class="h-[45px] w-[72px] shrink-0 rounded-[10px]" />
        <span class="min-w-0 flex-1">
          <span class="flex items-baseline justify-between gap-3">
            <span class="truncate text-[15px] text-ink">{{ r.course.title }}</span>
            <span class="shrink-0 text-[13px] text-mute opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden">占全部會員 {{ r.share }}%</span>
          </span>
          <span class="mt-1 flex items-center gap-2.5">
            <span class="bar bg-brand transition-colors group-hover:bg-brand-deep" :style="{ width: `calc((100% - 52px) * ${r.length})`, animationDelay: i * 50 + 'ms' }"></span>
            <span class="whitespace-nowrap font-display text-[15px] leading-none text-ink">{{ r.members }} 人</span>
          </span>
        </span>
      </router-link>
    </li>
  </ol>
</template>

<style scoped>
.bar { height: 10px; min-width: 3px; border-radius: 0 4px 4px 0; transform-origin: left; animation: grow 0.7s var(--ease-out) backwards; }
@keyframes grow { from { transform: scaleX(0); } }
</style>

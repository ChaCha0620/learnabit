<script setup>
import { computed } from 'vue'
import { getCourse } from '../../data/courses.js'
import { getLessons } from '../../data/curriculum.js'
import { postKinds, UNDO_MINUTES } from '../../utils/adminRules.js'
import { timeAgo } from '../../utils/format.js'

/** 一則留言（提問、回覆或評價）；brief 用在總覽，只看不能動 */
const props = defineProps({
  post: { type: Object, required: true },
  brief: { type: Boolean, default: false },
  disabled: { type: Boolean, default: false }
})
const emit = defineEmits(['remove', 'restore', 'member'])

const course = computed(() => getCourse(props.post.courseId))
const lesson = computed(() => props.post.lessonNo && getLessons(props.post.courseId).find((l) => l.no === props.post.lessonNo)?.label)
const minutesLeft = computed(() => Math.max(1, Math.ceil(UNDO_MINUTES - (Date.now() - Date.parse(props.post.deletedAt)) / 60_000)))
</script>

<template>
  <li class="flex items-start gap-3">
    <span class="grid size-10 shrink-0 place-items-center rounded-full bg-brand-soft font-display text-[16px] text-brand-deep" aria-hidden="true">{{ post.author.name.charAt(0) }}</span>
    <div class="min-w-0 flex-1">
      <p class="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-mute">
        <b v-if="brief" class="text-[15px] font-semibold text-ink">{{ post.author.name }}</b>
        <button v-else type="button" class="-my-1 min-h-8 text-[15px] font-semibold text-ink underline-offset-4 hover:underline" title="看這位會員" @click="emit('member', post.author.id)">{{ post.author.name }}</button>
        <span class="rounded-full bg-sunken px-2 py-px font-semibold text-body">{{ postKinds[post.kind] }}</span>
        <span v-if="post.stars" class="flex text-[14px] text-sun" role="img" :aria-label="`${post.stars} 顆星`"><AppIcon v-for="n in post.stars" :key="n" name="star-fill" /></span>
        <span>{{ timeAgo(post.createdAt) }}</span>
        <span v-if="post.hidden" class="rounded-full bg-warn-soft px-2 py-px font-semibold text-warn">因停權隱藏中</span>
      </p>
      <p class="text-[13px] leading-[1.6] text-mute"><router-link :to="{ name: 'courseDetail', params: { id: post.courseId } }" class="underline-offset-4 hover:text-ink hover:underline">{{ course.title }}</router-link><template v-if="lesson"> · 章節 {{ lesson }}</template></p>
      <p v-if="post.about && !brief" class="mt-2 line-clamp-2 border-l-[3px] border-line-strong pl-3 text-[14px] leading-[1.6] text-mute"><span class="sr-only">回覆的問題：</span>{{ post.about }}</p>
      <p v-if="post.text" class="mt-1.5 break-words text-[15px] leading-[1.65] text-ink" :class="brief ? 'line-clamp-2' : 'whitespace-pre-line'">{{ post.text }}</p>
      <p v-else class="mt-1.5 text-[15px] text-mute">只給了星等，沒有寫文字</p>
      <p v-if="post.deletedAt" class="mt-1.5 text-[13px] font-semibold text-warn">再 {{ minutesLeft }} 分鐘就會永久刪除</p>
    </div>
    <template v-if="!brief">
      <button v-if="post.deletedAt" type="button" class="btn btn-soft btn-sm" :disabled="disabled" @click="emit('restore', post)"><AppIcon name="arrow-counter-clockwise" />復原</button>
      <button v-else type="button" class="icon-btn -mr-2 -mt-1 hover:bg-bad-soft! hover:text-bad!" :aria-label="`刪除${post.author.name}的${postKinds[post.kind]}`" title="刪除" :disabled="disabled" @click="emit('remove', post)"><AppIcon name="trash-simple" /></button>
    </template>
  </li>
</template>

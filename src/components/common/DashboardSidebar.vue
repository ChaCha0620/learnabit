<script setup>
import { computed } from 'vue'
import SideNav from './SideNav.vue'
import UserAvatar from './UserAvatar.vue'
import AdminTag from '../admin/AdminTag.vue'
import { useAuth } from '../../composables/useAuth.js'
import { useLogout } from '../../composables/useLogout.js'
import { dashboardNav } from '../../data/dashboardNav.js'
import { useLearningStore } from '../../stores/learning.js'
import { WEEKDAYS } from '../../utils/coursePlan.js'
import { addDays, mondayOf, studyDay, toDateKey } from '../../utils/week.js'

const { userName, isAdmin } = useAuth()
const { leaving, logout } = useLogout({ pause: 600 })
const learning = useLearningStore()

const today = studyDay(new Date())
const week = computed(() => WEEKDAYS.map((name, i) => {
  const key = toDateKey(addDays(mondayOf(today), i))
  return { name, done: Boolean(learning.dailyCounts[key]), today: key === toDateKey(today) }
}))
</script>

<template>
  <!-- 桌面是側欄；較窄的螢幕改成內容上方的橫向選單 -->
  <div class="max-lg:mb-5 lg:p-3">
    <div class="rounded-[18px] bg-brand-soft p-4 max-lg:hidden">
      <div class="flex items-center gap-3">
        <UserAvatar :size="46" />
        <div class="min-w-0">
          <p class="flex items-center gap-2 text-[13px] text-body">Hi,<router-link v-if="isAdmin" :to="{ name: 'admin' }" title="前往管理後台"><AdminTag /></router-link></p>
          <p class="truncate font-display text-[19px] leading-[1.3] text-ink">{{ userName }}</p>
        </div>
      </div>
      <!-- 這週學了哪幾天：一天一個點，連續的會連起來 -->
      <ol class="mt-4 grid grid-cols-7" :aria-label="`這週有 ${week.filter((d) => d.done).length} 天上了課`">
        <li v-for="(d, i) in week" :key="d.name" class="relative grid justify-items-center gap-1 text-[12px]" :class="d.today ? 'font-semibold text-ink' : 'text-mute'">
          <span v-if="i && d.done && week[i - 1].done" class="absolute right-1/2 top-[7px] h-1.5 w-full bg-brand"></span>
          <span class="relative z-[1] grid size-5 place-items-center rounded-full text-[11px] text-white" :class="d.done ? 'bg-brand' : d.today ? 'bg-white ring-2 ring-inset ring-brand' : 'bg-white'"><AppIcon v-if="d.done" name="check" /></span>{{ d.name }}
        </li>
      </ol>
      <p v-if="learning.currentStreak" class="mt-3 flex items-center gap-1.5 text-[14px] font-semibold text-ink"><AppIcon name="fire-fill" class="text-[18px] text-coral" />連續學習 {{ learning.currentStreak }} 天</p>
    </div>

    <SideNav label="學習中心" :items="dashboardNav" />

    <button type="button" :disabled="leaving" class="mt-3 flex min-h-12 w-full items-center gap-3 border-t-2 border-dotted border-line px-4 pt-3 text-[15px] text-body transition-colors hover:text-bad disabled:pointer-events-none max-lg:hidden" @click="logout">
      <AppIcon :name="leaving ? 'circle-notch' : 'sign-out'" class="text-[20px]" :class="leaving && 'animate-spin text-bad'" />{{ leaving ? '登出中...' : '登出' }}
    </button>
  </div>
</template>

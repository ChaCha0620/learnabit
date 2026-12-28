<script setup>
import AdminTag from './AdminTag.vue'
import CatArt from '../common/CatArt.vue'
import SideNav from '../common/SideNav.vue'
import { useAdmin } from '../../composables/useAdmin.js'

/** locked：不是管理員，只剩回去的路 */
defineProps({ locked: { type: Boolean, default: false } })
const { demo, pages } = useAdmin()
const items = [
  { label: '總覽', icon: 'chart-bar-duotone', route: pages.overview },
  { label: '留言管理', icon: 'chats-circle-duotone', route: pages.posts },
  { label: '會員管理', icon: 'users-three-duotone', route: pages.members }
]
</script>

<template>
  <div class="max-lg:mb-5 lg:p-3">
    <!-- 上班貓坐在卡片下緣辦公 -->
    <div class="relative overflow-hidden rounded-[18px] bg-[#D7E8FA] px-4 pt-4 max-lg:hidden">
      <AdminTag v-if="!demo && !locked" class="mb-1" />
      <p class="font-display text-[21px] leading-[1.35] text-ink">{{ demo ? '示範後台' : '管理後台' }}</p>
      <CatArt pose="suit" class="mx-auto mb-[-22px] mt-1.5 w-[142px]" />
    </div>
    <SideNav v-if="!locked" label="管理後台" :items="items" />
    <router-link :to="{ name: demo || locked ? 'home' : 'schedule' }" class="mt-3 flex min-h-12 items-center gap-3 border-t-2 border-dotted border-line px-4 pt-3 text-[15px] text-body transition-colors hover:text-ink max-lg:hidden">
      <AppIcon name="arrow-left" class="text-[20px]" />{{ demo || locked ? '回首頁' : '回學習中心' }}
    </router-link>
  </div>
</template>

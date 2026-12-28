<script setup>
import { ref, shallowRef, watch } from 'vue'
import AdminWait from '../../components/admin/AdminWait.vue'
import JoinChart from '../../components/admin/JoinChart.vue'
import PopularCourses from '../../components/admin/PopularCourses.vue'
import PostItem from '../../components/admin/PostItem.vue'
import StatTile from '../../components/admin/StatTile.vue'
import { useAdmin } from '../../composables/useAdmin.js'

const { demo, pages, version, overview } = useAdmin()
const data = shallowRef(null)
const trouble = ref('')
async function load() {
  trouble.value = ''
  try {
    data.value = await overview()
  } catch (error) {
    trouble.value = error.message
  }
}
watch(version, load, { immediate: true })
</script>

<template>
  <div class="grid grid-cols-1 gap-5">
    <header class="mb-1">
      <h1 class="page-title">總覽</h1>
      <p class="page-desc">現在有多少人在用、最近在聊什麼。<template v-if="!demo">示範帳號的紀錄只在各自的瀏覽器裡，不算在內。</template></p>
    </header>

    <AdminWait v-if="!data" :trouble="trouble" @retry="load" />
    <template v-else>
      <div class="grid gap-4 sm:grid-cols-2 lg:gap-5 xl:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <StatTile icon="users-three-duotone" label="會員" :value="data.members.total" unit="人" :to="{ name: pages.members }" class="max-xl:col-span-full">
          近 7 天多了 <b>{{ data.members.joined }} 人</b>
          <template #chart><JoinChart :days="data.members.days" class="min-w-[190px] flex-1" /></template>
        </StatTile>
        <StatTile icon="clock-duotone" label="近 7 天上線" :value="data.members.online" unit="人" :to="{ name: pages.members, query: { sort: 'seen' } }">
          今天有 <b>{{ data.members.today }} 人</b>
        </StatTile>
        <StatTile icon="chats-circle-duotone" label="留言" :value="data.posts.total" unit="則" :to="{ name: pages.posts }">
          近 7 天多了 <b>{{ data.posts.recent }} 則</b>
        </StatTile>
      </div>

      <div class="grid gap-4 lg:gap-5 xl:grid-cols-2">
        <section class="panel" aria-labelledby="popular">
          <h2 id="popular" class="panel-title mb-3">最多人加入的課</h2>
          <PopularCourses v-if="data.courses.length" :courses="data.courses" :total="data.members.total" />
          <p v-else class="py-6 text-center text-[15px] text-mute">還沒有人加入課程</p>
        </section>
        <section class="panel" aria-labelledby="latest">
          <div class="mb-3 flex items-center justify-between gap-3">
            <h2 id="latest" class="panel-title">最新留言</h2>
            <router-link v-if="data.latest.length" :to="{ name: pages.posts }" class="dot-link -my-2.5">全部留言</router-link>
          </div>
          <ul v-if="data.latest.length" class="divide-y-2 divide-dotted divide-line *:py-4 *:first:pt-1 *:last:pb-0">
            <PostItem v-for="p in data.latest" :key="p.id" :post="p" brief />
          </ul>
          <p v-else class="py-6 text-center text-[15px] text-mute">還沒有人留言</p>
        </section>
      </div>
    </template>
  </div>
</template>

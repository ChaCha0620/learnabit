<script setup>
import { computed, ref, watch } from 'vue'
import AdminSidebar from '../components/admin/AdminSidebar.vue'
import CatArt from '../components/common/CatArt.vue'
import SidebarPages from '../components/common/SidebarPages.vue'
import { provideAdmin } from '../composables/useAdmin.js'
import { useAuth } from '../composables/useAuth.js'
import { useSyncStore } from '../stores/sync.js'
import { adminApi } from '../utils/adminApi.js'
import { adminDemo } from '../utils/adminDemo.js'

/** 管理後台與示範後台的外框 */
const props = defineProps({ demo: { type: Boolean, required: true } })
const { cloudId } = useAuth()
const sync = useSyncStore()

/* 是不是管理員由後端決定：任何一個請求被擋下來，整頁換成說明 */
const denied = ref(false)
watch(cloudId, (id) => { denied.value = !props.demo && !id }, { immediate: true })
const guarded = (work) => async (...args) => {
  try {
    return await work(...args)
  } catch (error) {
    if (['signed_out', 'not_admin'].includes(error.code)) {
      denied.value = true
      sync.syncNow() // 身分變了，標題列也馬上跟著更新
    }
    throw error
  }
}

/* 改完就重讀；失敗也要，通常是另一位管理員剛改過 */
const version = ref(0)
const changing = (work) => (...args) => guarded(work)(...args).finally(() => { version.value++ })

const source = props.demo ? adminDemo() : adminApi
const name = props.demo ? 'demoAdmin' : 'admin'
provideAdmin({
  demo: props.demo, version,
  pages: { overview: name, posts: `${name}Posts`, members: `${name}Members` },
  me: computed(() => (props.demo ? source.me : cloudId.value)),
  overview: guarded(source.overview), posts: guarded(source.posts), members: guarded(source.members), member: guarded(source.member),
  change: changing(source.change), restore: changing(source.restore),
  remove: async (post) => changing(await changing(source.remove)(post))
})
</script>

<template>
  <SidebarPages label="管理後台選單">
    <template #side><AdminSidebar :locked="denied" /></template>
    <template v-if="demo" #top>
      <p class="mb-6 flex items-start gap-3 rounded-[18px] bg-[#D7E8FA] px-5 py-3.5 text-[15px] leading-[1.6] text-ink">
        <AppIcon name="info" class="mt-[3px] text-[18px] text-brand" />
        <span><b class="font-display font-normal">這是示範後台。</b>會員和留言都是編的，按鈕都可以按按看，重新整理就會恢復原狀。</span>
      </p>
    </template>
    <template v-if="denied" #default>
      <section class="panel pb-12! text-center">
        <CatArt pose="side" class="mx-auto mb-3 w-[240px]" />
        <h1 class="text-[24px] text-ink">這一頁只有管理員看得到</h1>
        <p class="mx-auto mt-2 max-w-[420px] text-[15px] leading-[1.7] text-body">想看後台長什麼樣子，可以逛示範後台。</p>
        <div class="mt-6 flex flex-wrap justify-center gap-3">
          <router-link :to="{ name: 'demoAdmin' }" class="btn btn-primary">逛示範後台</router-link>
          <router-link :to="{ name: 'home' }" class="btn btn-ghost">回首頁</router-link>
        </div>
      </section>
    </template>
  </SidebarPages>
</template>

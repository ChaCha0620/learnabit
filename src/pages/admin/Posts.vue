<script setup>
import { computed, ref, watch } from 'vue'
import AdminList from '../../components/admin/AdminList.vue'
import MemberDialog from '../../components/admin/MemberDialog.vue'
import PostItem from '../../components/admin/PostItem.vue'
import ModalHost from '../../components/common/ModalHost.vue'
import { useAct, useAdmin } from '../../composables/useAdmin.js'
import { useAdminList } from '../../composables/useAdminList.js'
import { postKinds, UNDO_MINUTES } from '../../utils/adminRules.js'

const admin = useAdmin()
const kinds = [
  { key: 'all', label: '全部', empty: '還沒有人留言' },
  ...Object.entries(postKinds).map(([key, label]) => ({ key, label, empty: `還沒有${label}` })),
  { key: 'deleted', label: '已刪除', empty: '這一小時沒有刪過留言' }
]
const list = useAdminList(({ show, q, page, text }) => admin.posts({ show, q, page, who: text('who') }), kinds)

const { busy, act } = useAct()
const remove = (post) => act(() => admin.remove(post), `${postKinds[post.kind]}已刪除`, post.id)
const restore = (post) => act(() => admin.restore(post), '已復原', post.id)

/* 從會員那邊過來，只看一個人的留言 */
const who = computed(() => list.text('who'))
const person = ref('')
watch(who, async (id) => {
  person.value = ''
  if (!id) return
  const found = await admin.member(id).catch(() => null)
  if (id === who.value) person.value = found?.name || ''
}, { immediate: true })

const opened = ref('')
</script>

<template>
  <div>
    <AdminList title="留言管理" :desc="`所有課程的留言都在這裡，新的排在前面。刪掉的留 ${UNDO_MINUTES} 分鐘，這段時間都能復原。`" search="搜尋內容、作者或課名" :kinds="kinds" :list="list">
      <template v-if="who" #note>
        <p class="flex">
          <button type="button" class="chip border-brand-soft! bg-brand-soft! text-brand-deep!" @click="list.go({ who: undefined })">只看{{ person ? `「${person}」` : '這位會員' }}的留言<AppIcon name="x" class="text-[13px]" /><span class="sr-only">（按一下看所有人）</span></button>
        </p>
      </template>
      <TransitionGroup name="list" tag="ul" class="relative grid gap-3">
        <PostItem v-for="p in list.data.items" :key="p.id" :post="p" :disabled="busy || list.busy" class="rounded-[22px] bg-white p-4 shadow-sm md:p-5" @remove="remove" @restore="restore" @member="opened = $event" />
      </TransitionGroup>
    </AdminList>
    <ModalHost><MemberDialog v-if="opened" :id="opened" @close="opened = ''" /></ModalHost>
  </div>
</template>

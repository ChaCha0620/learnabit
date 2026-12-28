<script setup>
import { computed, ref } from 'vue'
import AdminList from '../../components/admin/AdminList.vue'
import AdminTag from '../../components/admin/AdminTag.vue'
import MemberDialog from '../../components/admin/MemberDialog.vue'
import ModalHost from '../../components/common/ModalHost.vue'
import { useAdmin } from '../../composables/useAdmin.js'
import { useAdminList } from '../../composables/useAdminList.js'
import { formatDate, lastSeen } from '../../utils/format.js'

const admin = useAdmin()
const kinds = [
  { key: 'all', label: '全部', empty: '還沒有會員' },
  { key: 'admin', label: '管理員', empty: '沒有管理員' },
  { key: 'suspended', label: '停權中', empty: '沒有人被停權' }
]
const list = useAdminList(({ show, q, page, text }) => admin.members({ show, q, page, sort: text('sort') === 'seen' ? 'seen' : '' }), kinds)
const sort = computed({ get: () => (list.text('sort') === 'seen' ? 'seen' : 'joined'), set: (value) => list.go({ sort: value === 'seen' ? value : undefined }) })
const opened = ref('')
</script>

<template>
  <div>
    <AdminList title="會員管理" desc="點一位會員，可以看資料、設為管理員或停權。" search="搜尋暱稱或 Email" :kinds="kinds" :list="list">
      <template #controls>
        <select v-model="sort" aria-label="排序" class="field sm:w-[170px]!">
          <option value="joined">最新加入</option>
          <option value="seen">最近上線</option>
        </select>
      </template>
      <!-- 寬的螢幕是一張表；手機收在名字下面，單位寫出來 -->
      <div class="overflow-hidden rounded-[24px] bg-white shadow-sm">
        <p class="row border-b border-line px-5 py-3 text-[13px] text-mute max-lg:hidden" aria-hidden="true"><span>會員</span><span>加入</span><span>最近上線</span><span class="text-right">課程</span><span class="text-right">留言</span></p>
        <ul class="divide-y divide-line">
          <li v-for="m in list.data.items" :key="m.id">
            <button type="button" class="row group w-full px-4 py-3.5 text-left transition-colors hover:bg-page lg:px-5" @click="opened = m.id">
              <span class="flex min-w-0 items-center gap-3">
                <span class="grid size-10 shrink-0 place-items-center rounded-full font-display text-[16px]" :class="m.suspendedAt ? 'bg-sunken text-mute' : 'bg-brand-soft text-brand-deep'" aria-hidden="true">{{ m.name.charAt(0) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-2"><b class="truncate text-[15px] font-semibold text-ink">{{ m.name }}</b><AdminTag v-if="m.admin" /><span v-if="m.suspendedAt" class="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-[12px] font-semibold text-warn">停權中</span></span>
                  <span class="block truncate text-[14px] text-mute">{{ m.email }}</span>
                </span>
              </span>
              <span class="facts">
                <span>{{ formatDate(m.createdAt) }}<i> 加入</i></span>
                <span>{{ lastSeen(m.seenAt) }}<i>上線</i></span>
                <span class="num">{{ m.courses }}<i> 門課</i></span>
                <span class="num">{{ m.posts }}<i> 則留言</i></span>
              </span>
            </button>
          </li>
        </ul>
      </div>
    </AdminList>
    <ModalHost><MemberDialog v-if="opened" :id="opened" @close="opened = ''" /></ModalHost>
  </div>
</template>

<style scoped>
.facts { display: grid; grid-template-columns: 122px 1fr; gap: 2px 0; margin: 5px 0 0 52px; font-size: 13px; color: var(--color-mute); }
.facts i { font-style: normal; }
@media (min-width: 640px) {
  .facts { grid-template-columns: 122px 112px 64px 1fr; }
}
@media (min-width: 1024px) {
  .row { display: grid; grid-template-columns: minmax(0, 1fr) 104px 104px 56px 56px; align-items: center; column-gap: 20px; }
  .facts { display: contents; }
  .facts > span { font-size: 14px; color: var(--color-body); }
  .facts i { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  .num { text-align: right; font-variant-numeric: tabular-nums; }
}
</style>

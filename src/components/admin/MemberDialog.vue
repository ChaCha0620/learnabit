<script setup>
import { computed, ref, shallowRef, watch } from 'vue'
import AdminTag from './AdminTag.vue'
import AiWriting from '../common/AiWriting.vue'
import ModalCard from '../common/ModalCard.vue'
import { useAct, useAdmin } from '../../composables/useAdmin.js'
import { canPromote, canSuspend } from '../../utils/adminRules.js'
import { formatDate, lastSeen } from '../../utils/format.js'

/** 一位會員的資料與可以做的事；每個動作先寫清楚會發生什麼，做完還能復原 */
const props = defineProps({ id: { type: String, required: true } })
const emit = defineEmits(['close'])
const admin = useAdmin()

const member = shallowRef(null)
const trouble = ref('')
watch(admin.version, async () => {
  trouble.value = ''
  try {
    member.value = await admin.member(props.id)
  } catch (error) {
    member.value = null
    trouble.value = error.message
  }
}, { immediate: true })

const { busy, act } = useAct()
const change = (key, on, message) => act(async () => {
  await admin.change(props.id, { [key]: on })
  return () => admin.change(props.id, { [key]: !on })
}, message, props.id)

const actions = computed(() => {
  const m = member.value
  return [
    m.admin && { label: '取消管理員', text: '變回一般會員，不能再進管理後台。要停權的話，得先取消。', style: 'btn-ghost', run: () => change('admin', false, `「${m.name}」現在是一般會員`) },
    canPromote(m) && { label: '設為管理員', text: '可以進管理後台：看所有會員的 Email、刪除留言、停權會員。', style: 'btn-ghost', run: () => change('admin', true, `「${m.name}」現在是管理員`) },
    m.suspendedAt && { label: '解除停權', text: '可以重新登入，寫過的留言也會恢復。', style: 'btn-primary', run: () => change('suspended', false, `已解除「${m.name}」的停權`) },
    canSuspend(m) && { label: '停權', text: '馬上登出，也不能再登入；寫過的留言先藏起來。學習紀錄會留著，解除之後全部恢復。', style: 'btn-red', run: () => change('suspended', true, `「${m.name}」已停權`) }
  ].filter(Boolean)
})
</script>

<template>
  <ModalCard :labelledby="member ? 'member-name' : undefined" :label="member ? undefined : '會員資料'" width="max-w-[520px]" class="p-6 sm:p-8" @close="emit('close')">
    <template v-if="member">
      <div class="flex items-center gap-4 pr-10">
        <span class="grid size-14 shrink-0 place-items-center rounded-full font-display text-[22px]" :class="member.suspendedAt ? 'bg-sunken text-mute' : 'bg-brand-soft text-brand-deep'" aria-hidden="true">{{ member.name.charAt(0) }}</span>
        <div class="min-w-0">
          <h2 id="member-name" class="flex flex-wrap items-center gap-x-2 gap-y-1 text-[22px] leading-[1.35] text-ink"><span class="break-all">{{ member.name }}</span><AdminTag v-if="member.admin" /><span v-if="member.suspendedAt" class="rounded-full bg-warn-soft px-2 py-0.5 font-sans text-[12px] font-semibold text-warn">{{ formatDate(member.suspendedAt) }} 起停權</span></h2>
          <p class="mt-0.5 break-all text-[15px] text-mute">{{ member.email }}</p>
        </div>
      </div>

      <dl class="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 rounded-[20px] bg-page p-5 sm:grid-cols-4">
        <div v-for="[label, value] in [['加入', formatDate(member.createdAt)], ['最近上線', lastSeen(member.seenAt)], ['加入的課', `${member.courses} 門`], ['留言', `${member.posts} 則`]]" :key="label">
          <dt class="text-[13px] text-mute">{{ label }}</dt>
          <dd class="mt-0.5 whitespace-nowrap text-[15px] font-semibold text-ink">{{ value }}</dd>
        </div>
      </dl>
      <router-link v-if="member.posts" :to="{ name: admin.pages.posts, query: { who: member.id } }" class="dot-link mt-2" @click="emit('close')">看這 {{ member.posts }} 則留言</router-link>

      <p v-if="member.id === admin.me.value" class="mt-5 text-[15px] leading-[1.7] text-body">這是你自己。要改自己的權限，請另一位管理員幫忙。</p>
      <ul v-else class="mt-4 divide-y-2 divide-dotted divide-line border-t-2 border-dotted border-line">
        <li v-for="a in actions" :key="a.label" class="flex flex-wrap items-center gap-x-5 gap-y-3 py-4 last:pb-0">
          <p class="min-w-[240px] flex-1 text-[15px] leading-[1.65] text-body">{{ a.text }}</p>
          <button type="button" class="btn btn-sm min-w-[104px] max-sm:w-full" :class="a.style" :disabled="busy" @click="a.run">{{ a.label }}</button>
        </li>
      </ul>
    </template>
    <p v-else-if="trouble" role="alert" class="pr-10 text-[16px] leading-[1.7] text-ink">{{ trouble }}</p>
    <template v-else><span role="status" class="sr-only">正在讀取</span><AiWriting :lines="5" class="pr-10" /></template>
  </ModalCard>
</template>

<script setup>
import Footer from './Footer.vue'
import Header from './Header.vue'
import SidebarLayout from './SidebarLayout.vue'
import { canTransition } from '../../utils/pageTransition.js'

/** 左邊選單固定、右邊換頁的一組頁面（學習中心、管理後台）：side 放選單，top 放每一頁上方都有的內容 */
defineProps({ label: { type: String, required: true } })
const native = canTransition()
</script>

<template>
  <div class="flex min-h-screen flex-col bg-page">
    <Header />
    <SidebarLayout :label="label" class="flex-1">
      <template #side><slot name="side" /></template>
      <slot name="top" />
      <slot>
        <router-view v-slot="{ Component }">
          <component :is="Component" v-if="native" />
          <Transition v-else name="page" mode="out-in">
            <component :is="Component" />
          </Transition>
        </router-view>
      </slot>
    </SidebarLayout>
    <Footer />
  </div>
</template>

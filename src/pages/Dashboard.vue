<script setup>
import DashboardSidebar from '../components/common/DashboardSidebar.vue'
import SidebarPages from '../components/common/SidebarPages.vue'
</script>

<template>
  <SidebarPages label="學習中心選單">
    <template #side><DashboardSidebar /></template>
  </SidebarPages>
</template>

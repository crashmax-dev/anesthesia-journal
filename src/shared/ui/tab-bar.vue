<template>
  <nav
    class="tabbar"
    aria-label="Разделы"
  >
    <router-link
      v-for="tab in tabs"
      :key="tab.label"
      class="tab"
      :class="{ 'is-active': accountingOnHistory(tab.to.name) }"
      v-bind="accountingOnHistory(tab.to.name) ? { 'aria-current': 'page' } : {}"
      :to="tab.to"
    >
      <component
        :is="tab.icon"
        :size="20"
      />
      {{ tab.label }}
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router'
import { CalendarDays, ChartNoAxesColumn, NotebookPen, Settings } from '@lucide/vue'

const route = useRoute()

const tabs = [
  {
    to: { name: 'accounting' },
    label: 'Учет',
    icon: NotebookPen,
  },
  {
    to: { name: 'calendar' },
    label: 'Календарь',
    icon: CalendarDays,
  },
  {
    to: { name: 'reports' },
    label: 'Отчеты',
    icon: ChartNoAxesColumn,
  },
  {
    to: { name: 'more' },
    label: 'Настройки',
    icon: Settings,
  },
]

function accountingOnHistory(name: string) {
  return name === 'accounting' && route.name === 'history'
}
</script>

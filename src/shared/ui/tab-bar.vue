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
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { CalendarDays, ChartNoAxesColumn, NotebookPen, Settings } from '@lucide/vue'

import { formatMonthParam, parseMonthParam } from '@/shared/domain/dates'

const route = useRoute()
const monthQuery = computed(() => {
  const month = parseMonthParam(route.query.month)
  return month
    ? {
        month: formatMonthParam(month),
      }
    : {}
})

const tabs = computed(() => [
  {
    to: { name: 'accounting', query: monthQuery.value },
    label: 'Учет',
    icon: NotebookPen,
  },
  {
    to: { name: 'calendar', query: monthQuery.value },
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
])

function accountingOnHistory(name: string) {
  return name === 'accounting' && route.name === 'history'
}
</script>

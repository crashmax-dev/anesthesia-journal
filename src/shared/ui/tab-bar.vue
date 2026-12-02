<template>
  <nav
    class="tabbar"
    aria-label="Разделы"
  >
    <router-link
      v-for="tab in tabs"
      :key="tab.id"
      v-slot="{ href, navigate }"
      custom
      :to="tab.to"
    >
      <a
        class="tab"
        :class="{ 'is-active': current(tab.id) }"
        :href="href"
        :aria-current="current(tab.id) ? 'page' : undefined"
        @click="navigate"
      >
        <component
          :is="tab.icon"
          :size="20"
        />
        {{ tab.label }}
      </a>
    </router-link>
  </nav>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { CalendarDays, ChartNoAxesColumn, NotebookPen, Settings } from '@lucide/vue'

import { formatMonthParam, parseMonthParam } from '@/shared/domain/dates'

const TAB_ROUTES = {
  accounting: ['accounting', 'history'],
  calendar: ['calendar', 'calendar-day'],
  reports: ['reports'],
  more: [
    'more',
    'services',
    'shift-types',
    'backup',
  ],
} as const

type TabId = keyof typeof TAB_ROUTES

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
    id: 'accounting' as const,
    to: { name: 'accounting' as const, query: monthQuery.value },
    label: 'Учет',
    icon: NotebookPen,
  },
  {
    id: 'calendar' as const,
    to: { name: 'calendar' as const, query: monthQuery.value },
    label: 'Календарь',
    icon: CalendarDays,
  },
  {
    id: 'reports' as const,
    to: route.name === 'reports'
      ? { name: 'reports' as const, query: route.query }
      : { name: 'reports' as const, query: monthQuery.value },
    label: 'Отчеты',
    icon: ChartNoAxesColumn,
  },
  {
    id: 'more' as const,
    to: { name: 'more' as const },
    label: 'Настройки',
    icon: Settings,
  },
])

function current(id: TabId) {
  const name = route.name
  return typeof name === 'string' && (TAB_ROUTES[id] as readonly string[]).includes(name)
}
</script>

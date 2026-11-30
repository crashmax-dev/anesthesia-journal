<template>
  <section>
    <page-header title="Учет" />
    <div class="below">
      <month-switcher
        :month="month"
        @shift="shift"
      />
    </div>
    <p class="total-pill">
      <strong class="count">{{ total }}</strong>
      <span class="muted">за месяц</span>
    </p>
    <div class="link-list below">
      <router-link :to="historyLink">
        <history :size="18" />
        <span>История</span>
        <chevron-right :size="18" />
      </router-link>
    </div>
    <ul class="list">
      <li
        v-for="service in services"
        :key="service.id"
      >
        <div class="row">
          <span
            class="swatch"
            :style="{ background: service.color }"
          />
          <router-link
            class="row-link"
            :to="serviceHistoryLink(service.id)"
          >
            <strong>{{ service.name }}</strong>
            <span class="meta">История</span>
          </router-link>
          <span class="count">{{ countForMonth(journal.entries, service.id, period) }}</span>
          <button
            class="icon-btn"
            type="button"
            :aria-label="`Добавить: ${service.name}`"
            @click="add(service.id)"
          >
            <plus :size="20" />
          </button>
        </div>
      </li>
    </ul>
    <p
      v-if="total === 0"
      class="muted"
    >
      За этот месяц записей пока нет.
    </p>
    <service-entry-drawer
      v-model:open="drawerOpen"
      :service-type-id="presetId"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight, History, Plus } from '@lucide/vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import PageHeader from '@/shared/ui/page-header.vue'
import MonthSwitcher from '@/shared/ui/month-switcher.vue'
import ServiceEntryDrawer from '@/features/service-entry/service-entry-drawer.vue'
import { useJournal } from '@/shared/state/journal'
import { countForMonth } from '@/shared/domain/stats'
import { currentMonthDate, formatMonthParam, monthPeriod, parseMonthParam } from '@/shared/domain/dates'

const journal = useJournal()
const route = useRoute()
const router = useRouter()
const month = computed(() => parseMonthParam(route.query.month) ?? currentMonthDate())
const period = computed(() => monthPeriod(month.value))
const services = computed(() => journal.serviceTypes.filter(item => !item.archived))
const total = computed(() => services.value.reduce((sum, item) => sum + countForMonth(journal.entries, item.id, period.value), 0))
const drawerOpen = ref(false)
const presetId = ref<string | null>(null)

function shift(delta: number) {
  router.replace({
    query: {
      month: formatMonthParam(month.value.add({ months: delta })),
    },
  })
}

const historyLink = computed(() => ({
  name: 'history' as const,
  query: {
    month: formatMonthParam(month.value),
  },
}))

function serviceHistoryLink(id: string) {
  return {
    name: 'history' as const,
    query: {
      service: id,
      month: formatMonthParam(month.value),
    },
  }
}

function add(id: string) {
  presetId.value = id
  drawerOpen.value = true
}
</script>

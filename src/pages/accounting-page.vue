<template>
  <section>
    <page-header title="Учет" />
    <div style="margin-top: 18px">
      <month-switcher
        :month="month"
        @shift="shift"
      />
    </div>
    <p class="total-pill">
      <strong class="count">{{ total }}</strong>
      <span class="muted">за месяц</span>
    </p>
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
          <button
            type="button"
            style="all: unset; cursor: pointer"
            @click="openHistory(service.id)"
          >
            <strong>{{ service.name }}</strong>
            <span class="meta">История</span>
          </button>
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
import { Plus } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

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

function add(id: string) {
  presetId.value = id
  drawerOpen.value = true
}

function openHistory(id: string) {
  router.push({
    name: 'history',
    query: {
      service: id,
      month: formatMonthParam(month.value),
    },
  })
}
</script>

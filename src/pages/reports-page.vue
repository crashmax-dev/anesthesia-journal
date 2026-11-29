<template>
  <section>
    <page-header title="Отчеты" />
    <div
      class="segmented"
      style="margin-top: 16px"
    >
      <button
        type="button"
        :data-active="mode === 'month'"
        @click="mode = 'month'"
      >
        Месяц
      </button>
      <button
        type="button"
        :data-active="mode === 'year'"
        @click="mode = 'year'"
      >
        Год
      </button>
      <button
        type="button"
        :data-active="mode === 'range'"
        @click="mode = 'range'"
      >
        Период
      </button>
    </div>
    <div style="margin-top: 16px">
      <month-switcher
        v-if="mode === 'month'"
        :month="anchor"
        @shift="shiftMonth"
      />
      <div
        v-else-if="mode === 'year'"
        class="month-switch"
      >
        <button
          class="btn btn-ghost"
          type="button"
          aria-label="Предыдущий год"
          @click="shiftYear(-1)"
        >
          <chevron-left :size="18" />
        </button>
        <strong>{{ anchor.year }}</strong>
        <button
          class="btn btn-ghost"
          type="button"
          aria-label="Следующий год"
          @click="shiftYear(1)"
        >
          <chevron-right :size="18" />
        </button>
      </div>
      <date-range-field
        v-else
        v-model:start="start"
        v-model:end="end"
      />
    </div>
    <div
      class="stack"
      style="margin-top: 16px"
    >
      <article class="stat">
        <span class="muted">Услуги</span>
        <p class="count">
          {{ report.serviceTotal }} <small class="muted">{{ delta(report.serviceTotal, report.previousServiceTotal) }}</small>
        </p>
      </article>
      <article class="stat">
        <span class="muted">Смены и часы</span>
        <p class="count">
          {{ report.shiftCount }} <small class="muted">{{ formatMinutes(report.minutes) }}</small>
        </p>
        <p class="meta">
          К прошлому периоду: {{ delta(report.shiftCount, report.previousShiftCount) }} смен, {{ formatMinutes(report.minutes - report.previousMinutes) }}
        </p>
      </article>
      <article class="stat">
        <span class="muted">Дни без смен</span>
        <p class="count">
          {{ report.daysOff }} <small class="muted">из {{ report.dayCount }}</small>
        </p>
      </article>
    </div>
    <ul class="list">
      <li
        v-for="item in report.services"
        :key="item.serviceTypeId"
        class="row"
        style="grid-template-columns: auto 1fr auto"
      >
        <span
          class="swatch"
          :style="{ background: item.color }"
        />
        <span>{{ item.name }}</span>
        <span class="count">{{ item.total }} <small class="muted">{{ delta(item.total, item.previous) }}</small></span>
      </li>
    </ul>
    <div
      v-if="chartItems.length"
      class="card chart-wrap"
      style="margin-top: 16px"
    >
      <service-chart
        :labels="chartItems.map(item => item.name)"
        :values="chartItems.map(item => item.total)"
        :colors="chartItems.map(item => item.color)"
      />
    </div>
    <ul class="list">
      <li
        v-for="item in report.shiftsByType"
        :key="item.shiftTypeId"
        class="row"
        style="grid-template-columns: auto 1fr auto"
      >
        <span
          class="swatch"
          :style="{ background: item.color }"
        />
        <span>{{ item.name }}</span>
        <span>{{ item.count }} · {{ formatMinutes(item.minutes) }}</span>
      </li>
    </ul>
    <p class="muted">
      {{ mode === 'month' ? formatMonth(anchor) : 'Сравнение с предыдущим периодом той же длины.' }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { endOfMonth } from '@internationalized/date'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { computed, defineAsyncComponent, ref, shallowRef } from 'vue'
import type { CalendarDate } from '@internationalized/date'

import PageHeader from '@/shared/ui/page-header.vue'
import MonthSwitcher from '@/shared/ui/month-switcher.vue'
import DateRangeField from '@/shared/ui/date-range-field.vue'
import { buildReport } from '@/shared/domain/stats'
import { useJournal } from '@/shared/state/journal'
import { currentMonthDate, formatMinutes, formatMonth, monthPeriod, rangePeriod, yearPeriod } from '@/shared/domain/dates'

const ServiceChart = defineAsyncComponent(() => import('@/pages/service-chart.vue'))
const journal = useJournal()
const mode = ref<'month' | 'year' | 'range'>('month')
const anchor = shallowRef<CalendarDate>(currentMonthDate())
const start = shallowRef<CalendarDate>(currentMonthDate())
const end = shallowRef<CalendarDate>(endOfMonth(currentMonthDate()))
const period = computed(() => {
  if (mode.value === 'year') return yearPeriod(anchor.value)
  if (mode.value === 'range') return rangePeriod(start.value, end.value)
  return monthPeriod(anchor.value)
})
const report = computed(() => buildReport(journal, period.value))
const chartItems = computed(() => report.value.services.filter(item => item.total > 0))

function delta(current: number, previous: number) {
  const diff = current - previous
  return diff > 0
    ? `+${diff}`
    : String(diff)
}

function shiftMonth(deltaMonths: number) {
  anchor.value = anchor.value.add({ months: deltaMonths })
}

function shiftYear(deltaYears: number) {
  anchor.value = anchor.value.add({ years: deltaYears })
}
</script>

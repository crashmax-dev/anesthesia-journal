<template>
  <section>
    <page-header title="Отчеты" />
    <div class="segmented below">
      <button
        type="button"
        :data-active="mode === 'month'"
        :aria-pressed="mode === 'month'"
        @click="setMode('month')"
      >
        Месяц
      </button>
      <button
        type="button"
        :data-active="mode === 'year'"
        :aria-pressed="mode === 'year'"
        @click="setMode('year')"
      >
        Год
      </button>
      <button
        type="button"
        :data-active="mode === 'range'"
        :aria-pressed="mode === 'range'"
        @click="setMode('range')"
      >
        Период
      </button>
    </div>
    <div class="below">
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
    <div class="stack below">
      <article class="stat">
        <span class="muted">Услуги</span>
        <p class="count">
          {{ report.serviceTotal }}
        </p>
        <p
          v-if="serviceCompare"
          class="meta"
        >
          {{ serviceCompare }}
        </p>
      </article>
      <article class="stat">
        <span class="muted">Смены и часы</span>
        <p class="count">
          {{ report.shiftCount }} <small class="muted">{{ formatMinutes(report.minutes) }}</small>
        </p>
        <p
          v-if="shiftCompare"
          class="meta"
        >
          {{ shiftCompare }}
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
        <span>
          {{ item.name }}
          <span
            v-if="countPhrase(item.total - item.previous)"
            class="meta"
          >{{ countPhrase(item.total - item.previous) }}</span>
        </span>
        <span class="count">{{ item.total }}</span>
      </li>
    </ul>
    <div
      v-if="chartItems.length"
      class="card chart-wrap below"
      aria-hidden="true"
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
      Сравнение с предыдущим периодом той же длины.
    </p>
  </section>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { endOfMonth, startOfMonth } from '@internationalized/date'
import { isNavigationFailure, useRoute, useRouter } from 'vue-router'
import {
  computed,
  defineAsyncComponent,
  nextTick,
  onMounted,
  ref,
  shallowRef,
  watch,
} from 'vue'
import type { LocationQuery } from 'vue-router'
import type { CalendarDate } from '@internationalized/date'

import PageHeader from '@/shared/ui/page-header.vue'
import MonthSwitcher from '@/shared/ui/month-switcher.vue'
import DateRangeField from '@/shared/ui/date-range-field.vue'
import { buildReport } from '@/shared/domain/stats'
import { useJournal } from '@/shared/state/journal'
import {
  currentMonthDate,
  formatMinutes,
  formatMonthParam,
  monthPeriod,
  parseDayParam,
  parseMonthParam,
  rangePeriod,
  yearPeriod,
} from '@/shared/domain/dates'

type ReportView = 'month' | 'year' | 'range'
type ReportQuery = Partial<Record<'month' | 'view' | 'from' | 'to', string>>

const ServiceChart = defineAsyncComponent(() => import('@/shared/ui/service-chart.vue'))
const journal = useJournal()
const route = useRoute()
const router = useRouter()
const initialMonth = parseMonthParam(route.query.month) ?? currentMonthDate()
const mode = ref<ReportView>(readView(route.query.view))
const anchor = shallowRef<CalendarDate>(initialMonth)
const initialStart = parseDayParam(route.query.from) ?? initialMonth
const initialEnd = parseDayParam(route.query.to) ?? endOfMonth(initialMonth)
const start = shallowRef<CalendarDate>(initialStart)
const end = shallowRef<CalendarDate>(initialEnd.compare(initialStart) < 0
  ? initialStart
  : initialEnd)
let applying = false

const period = computed(() => {
  if (mode.value === 'year') return yearPeriod(anchor.value)
  if (mode.value === 'range') return rangePeriod(start.value, end.value)
  return monthPeriod(anchor.value)
})
const report = computed(() => buildReport(journal, period.value))
const chartItems = computed(() => report.value.services.filter(item => item.total > 0))
const serviceCompare = computed(() => {
  const phrase = countPhrase(report.value.serviceTotal - report.value.previousServiceTotal)
  return phrase
    ? `К прошлому периоду: ${phrase}`
    : ''
})
const shiftCompare = computed(() => {
  const countDiff = report.value.shiftCount - report.value.previousShiftCount
  const minuteDiff = report.value.minutes - report.value.previousMinutes
  const parts: string[] = []
  if (countDiff !== 0) {
    const amount = Math.abs(countDiff)
    const word = plural(amount, ['смену', 'смены', 'смен'])
    parts.push(countDiff > 0
      ? `на ${amount} ${word} больше`
      : `на ${amount} ${word} меньше`)
  }
  if (minuteDiff !== 0) {
    const text = formatMinutes(Math.abs(minuteDiff))
    parts.push(minuteDiff > 0
      ? `на ${text} больше`
      : `на ${text} меньше`)
  }
  return parts.length
    ? `К прошлому периоду: ${parts.join(', ')}`
    : ''
})

watch([mode, anchor, start, end], () => {
  if (applying) return
  publish()
})

watch(() => route.fullPath, () => {
  if (route.name !== 'reports') return
  if (sameQuery(route.query, reportQuery())) return
  applyFromRoute()
})

onMounted(() => {
  publish()
})

function readView(value: unknown): ReportView {
  if (value === 'year' || value === 'range') return value
  return 'month'
}

function plural(count: number, forms: [string, string, string]) {
  const value = Math.abs(count) % 100
  const last = value % 10
  if (value > 10 && value < 20) return forms[2]
  if (last > 1 && last < 5) return forms[1]
  if (last === 1) return forms[0]
  return forms[2]
}

function countPhrase(diff: number) {
  if (diff === 0) return ''
  const amount = Math.abs(diff)
  return diff > 0
    ? `на ${amount} больше`
    : `на ${amount} меньше`
}

function reportQuery(): ReportQuery {
  if (mode.value === 'year') {
    return {
      month: formatMonthParam(anchor.value),
      view: 'year',
    }
  }
  if (mode.value === 'range') {
    return {
      month: formatMonthParam(start.value),
      view: 'range',
      from: start.value.toString(),
      to: end.value.toString(),
    }
  }
  return {
    month: formatMonthParam(anchor.value),
  }
}

function queryText(query: LocationQuery, key: string) {
  const value = query[key]
  return typeof value === 'string'
    ? value
    : undefined
}

function sameQuery(query: LocationQuery, next: ReportQuery) {
  return (['month', 'view', 'from', 'to'] as const).every(key => queryText(query, key) === next[key])
}

function publish() {
  const next = reportQuery()
  if (sameQuery(route.query, next)) return
  void router.replace({ query: next }).catch((error: unknown) => {
    if (!isNavigationFailure(error)) throw error
  })
}

function assignDate(current: CalendarDate, next: CalendarDate, write: (value: CalendarDate) => void) {
  if (current.compare(next) !== 0) write(next)
}

function applyFromRoute() {
  applying = true
  const nextMode = readView(route.query.view)
  const nextMonth = parseMonthParam(route.query.month) ?? currentMonthDate()
  if (mode.value !== nextMode) mode.value = nextMode
  assignDate(anchor.value, nextMonth, (value) => {
    anchor.value = value
  })
  const nextStart = parseDayParam(route.query.from) ?? nextMonth
  const nextEndRaw = parseDayParam(route.query.to) ?? endOfMonth(nextMonth)
  const nextEnd = nextEndRaw.compare(nextStart) < 0
    ? nextStart
    : nextEndRaw
  assignDate(start.value, nextStart, (value) => {
    start.value = value
  })
  assignDate(end.value, nextEnd, (value) => {
    end.value = value
  })
  void nextTick(() => {
    applying = false
  })
}

function setMode(next: ReportView) {
  if (next === mode.value) return
  if (next === 'range') {
    start.value = anchor.value
    end.value = endOfMonth(anchor.value)
  } else if (mode.value === 'range') {
    anchor.value = startOfMonth(start.value)
  }
  mode.value = next
}

function shiftMonth(deltaMonths: number) {
  anchor.value = anchor.value.add({ months: deltaMonths })
}

function shiftYear(deltaYears: number) {
  anchor.value = anchor.value.add({ years: deltaYears })
}
</script>

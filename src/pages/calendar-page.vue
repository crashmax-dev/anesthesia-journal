<template>
  <section>
    <page-header title="Календарь" />
    <div style="margin: 18px 0">
      <month-switcher
        :month="month"
        @shift="shift"
      />
    </div>
    <div class="calendar-grid">
      <span
        v-for="label in WEEKDAYS"
        :key="label"
        class="weekday"
      >{{ label }}</span>
      <router-link
        v-for="day in days"
        :key="day.toString()"
        class="day-cell"
        :data-outside="day.month !== month.month"
        :data-today="day.compare(todayDate) === 0"
        :to="{ name: 'calendar-day', params: { date: day.toString() }, query: { month: formatMonthParam(month) } }"
      >
        <strong>{{ day.day }}</strong>
        <span
          v-if="bars(day).length || dotCount(day)"
          class="day-marks"
        >
          <span
            v-if="bars(day).length"
            class="day-bars"
          >
            <span
              v-for="bar in bars(day)"
              :key="bar.id"
              :style="{ background: bar.color }"
            />
          </span>
          <span
            v-if="dotCount(day)"
            class="dots"
          >
            <i
              v-for="index in dotCount(day)"
              :key="index"
            />
          </span>
        </span>
      </router-link>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { today } from '@internationalized/date'
import { RouterLink, useRoute, useRouter } from 'vue-router'

import PageHeader from '@/shared/ui/page-header.vue'
import MonthSwitcher from '@/shared/ui/month-switcher.vue'
import { useJournal } from '@/shared/state/journal'
import { overlapsDay } from '@/shared/domain/shifts'
import { entriesOnDate } from '@/shared/domain/stats'
import { currentMonthDate, formatMonthParam, monthGrid, parseMonthParam, TZ, WEEKDAYS } from '@/shared/domain/dates'

const journal = useJournal()
const route = useRoute()
const router = useRouter()
const month = computed(() => parseMonthParam(route.query.month) ?? currentMonthDate())
const days = computed(() => monthGrid(month.value))
const todayDate = today(TZ)

function shift(delta: number) {
  router.replace({
    query: {
      month: formatMonthParam(month.value.add({ months: delta })),
    },
  })
}

function bars(day: (typeof days.value)[number]) {
  return journal.shifts.filter(shift => overlapsDay(shift.startAt, shift.endAt, day)).slice(0, 2)
}

function dotCount(day: (typeof days.value)[number]) {
  return Math.min(entriesOnDate(journal.entries, day).length, 3)
}
</script>

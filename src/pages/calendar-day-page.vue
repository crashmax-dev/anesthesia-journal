<template>
  <section v-if="date">
    <page-header
      :title="formatDayLong(day)"
      :parents="[{ label: 'Календарь', to: { name: 'calendar', query: route.query } }]"
    />
    <p class="total-pill">
      <strong class="count">{{ total }}</strong><span class="muted">услуг</span>
    </p>
    <div
      class="split"
      style="margin-top: 16px"
    >
      <button
        class="btn btn-primary"
        type="button"
        @click="openShift(null)"
      >
        Смена
      </button>
      <button
        class="btn"
        type="button"
        @click="openEvent(null)"
      >
        Событие
      </button>
    </div>
    <h2
      class="page-kicker"
      style="margin-top: 22px"
    >
      Смены
    </h2>
    <ul class="list">
      <li
        v-for="shift in shifts"
        :key="shift.id"
      >
        <button
          class="row"
          type="button"
          style="width: 100%"
          @click="openShift(shift)"
        >
          <span
            class="swatch"
            :style="{ background: shift.color }"
          />
          <span>
            <strong>{{ shift.title }}</strong>
            <span class="meta">{{ shiftSpan(shift) }}</span>
          </span>
        </button>
      </li>
    </ul>
    <p
      v-if="shifts.length === 0"
      class="muted"
    >
      Смены нет. Услуги все равно можно смотреть.
    </p>
    <h2
      class="page-kicker"
      style="margin-top: 22px"
    >
      События
    </h2>
    <ul class="list">
      <li
        v-for="event in events"
        :key="event.id"
      >
        <button
          class="row"
          type="button"
          style="width: 100%"
          @click="openEvent(event)"
        >
          <span
            class="swatch"
            :style="{ background: event.color }"
          />
          <span>
            <strong>{{ event.title }}</strong>
            <span class="meta">{{ event.allDay ? 'Весь день' : formatTime(event.startAt) }}</span>
          </span>
        </button>
      </li>
    </ul>
    <h2
      class="page-kicker"
      style="margin-top: 22px"
    >
      Услуги
    </h2>
    <ul class="list">
      <li
        v-for="entry in entries"
        :key="entry.id"
      >
        <button
          class="row"
          type="button"
          style="width: 100%"
          @click="openEntry(entry)"
        >
          <span>
            <strong>{{ entry.patientLastName }}</strong>
            <span class="meta">{{ nameOf(entry.serviceTypeId) }}<template v-if="entry.quantity > 1"> × {{ entry.quantity }}</template> · {{ formatTime(entry.performedAt) }}</span>
          </span>
        </button>
      </li>
    </ul>
    <p
      v-if="entries.length === 0"
      class="muted"
    >
      В этот день услуг нет.
    </p>
    <shift-drawer
      v-model:open="shiftOpen"
      :date="day"
      :shift="editingShift"
    />
    <event-drawer
      v-model:open="eventOpen"
      :date="day"
      :event="editingEvent"
    />
    <service-entry-drawer
      v-model:open="entryOpen"
      :entry="editingEntry"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import PageHeader from '@/shared/ui/page-header.vue'
import EventDrawer from '@/features/events/event-drawer.vue'
import ShiftDrawer from '@/features/shifts/shift-drawer.vue'
import ServiceEntryDrawer from '@/features/service-entry/service-entry-drawer.vue'
import { useJournal } from '@/shared/state/journal'
import { entriesOnDate } from '@/shared/domain/stats'
import { eventOnDay, overlapsDay } from '@/shared/domain/shifts'
import { formatDayLong, formatShortDay, formatTime, parseDayParam } from '@/shared/domain/dates'
import type { CalendarEvent, ServiceEntry, Shift } from '@/shared/db/types'

const journal = useJournal()
const route = useRoute()
const router = useRouter()
const date = computed(() => parseDayParam(route.params.date))
if (!date.value) router.replace({ name: 'calendar' })

const day = computed(() => date.value!)
const shifts = computed(() => journal.shifts.filter(item => overlapsDay(item.startAt, item.endAt, day.value)))
const events = computed(() => journal.events.filter(item => eventOnDay(item, day.value)))
const entries = computed(() => entriesOnDate(journal.entries, day.value))
const total = computed(() => entries.value.reduce((sum, entry) => sum + entry.quantity, 0))
const shiftOpen = ref(false)
const eventOpen = ref(false)
const entryOpen = ref(false)
const editingShift = ref<Shift | null>(null)
const editingEvent = ref<CalendarEvent | null>(null)
const editingEntry = ref<ServiceEntry | null>(null)

function nameOf(id: string) {
  return journal.serviceTypes.find(item => item.id === id)?.name ?? 'Услуга'
}

function shiftSpan(shift: Shift) {
  const end = formatShortDay(shift.startAt) === formatShortDay(shift.endAt)
    ? formatTime(shift.endAt)
    : `${formatShortDay(shift.endAt)} ${formatTime(shift.endAt)}`
  return `${formatTime(shift.startAt)}–${end}`
}

function openShift(shift: Shift | null) {
  editingShift.value = shift
  shiftOpen.value = true
}

function openEvent(event: CalendarEvent | null) {
  editingEvent.value = event
  eventOpen.value = true
}

function openEntry(entry: ServiceEntry) {
  editingEntry.value = entry
  entryOpen.value = true
}
</script>

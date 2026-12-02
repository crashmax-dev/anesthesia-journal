<template>
  <section v-if="date">
    <page-header
      :title="formatDayLong(day)"
      :parents="[{ label: 'Календарь', to: { name: 'calendar', query: route.query } }]"
    />
    <div class="day-bar">
      <p class="day-summary">
        {{ summary }}
      </p>
      <dropdown-menu-root>
        <dropdown-menu-trigger class="btn btn-ghost">
          <plus
            :size="18"
            aria-hidden="true"
          />
          Добавить
        </dropdown-menu-trigger>
        <dropdown-menu-portal>
          <dropdown-menu-content
            class="menu"
            align="end"
            :side-offset="8"
          >
            <dropdown-menu-item
              class="menu-item"
              @select="openShift(null)"
            >
              <strong>Новая смена</strong>
              <span class="meta">Интервал работы</span>
            </dropdown-menu-item>
            <dropdown-menu-item
              class="menu-item"
              @select="openEvent(null)"
            >
              <strong>Новое событие</strong>
              <span class="meta">Заметка, отпуск, совещание</span>
            </dropdown-menu-item>
          </dropdown-menu-content>
        </dropdown-menu-portal>
      </dropdown-menu-root>
    </div>
    <ul
      v-if="shifts.length"
      class="list"
    >
      <li
        v-for="shift in shifts"
        :key="shift.id"
      >
        <button
          class="row"
          type="button"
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
    <template v-if="events.length">
      <h2 class="section-head">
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
    </template>
    <h2 class="section-head">
      Услуги
      <span
        v-if="total"
        class="section-count"
      >{{ total }}</span>
    </h2>
    <ul
      v-if="entries.length"
      class="list"
    >
      <li
        v-for="entry in entries"
        :key="entry.id"
      >
        <button
          class="row row-single"
          type="button"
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
      v-else
      class="muted section-note"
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
import { Plus } from '@lucide/vue'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'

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
const summary = computed(() => {
  const [shift] = shifts.value
  let shiftPart = 'Без смены'
  if (shifts.value.length === 1 && shift) shiftPart = `${shift.title} · ${shiftSpan(shift)}`
  else if (shifts.value.length > 1) shiftPart = `${shifts.value.length} ${plural(shifts.value.length, ['смена', 'смены', 'смен'])}`
  if (!total.value) return shiftPart
  return `${shiftPart} · ${total.value} ${plural(total.value, ['услуга', 'услуги', 'услуг'])}`
})
const shiftOpen = ref(false)
const eventOpen = ref(false)
const entryOpen = ref(false)
const editingShift = ref<Shift | null>(null)
const editingEvent = ref<CalendarEvent | null>(null)
const editingEntry = ref<ServiceEntry | null>(null)

function plural(count: number, forms: [string, string, string]) {
  const [one, few, many] = forms
  const value = Math.abs(count) % 100
  const last = value % 10
  if (value > 10 && value < 20) return many
  if (last > 1 && last < 5) return few
  if (last === 1) return one
  return many
}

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

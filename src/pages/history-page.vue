<template>
  <section>
    <page-header
      title="История"
      :parents="[{ label: 'Учет', to: accountingLink }]"
    />
    <div
      class="stack"
      style="margin-top: 16px"
    >
      <label class="label">
        Фамилия
        <input
          v-model="query"
          class="field"
          placeholder="Поиск"
        >
      </label>
      <label class="label">
        Услуга
        <select
          v-model="serviceId"
          class="select"
        >
          <option value="">Все</option>
          <option
            v-for="service in journal.serviceTypes"
            :key="service.id"
            :value="service.id"
          >
            {{ service.name }}
          </option>
        </select>
      </label>
      <label class="check">
        <input
          v-model="whole"
          type="checkbox"
        >
        Весь период
      </label>
      <date-range-field
        v-if="!whole"
        v-model:start="start"
        v-model:end="end"
      />
    </div>
    <ul class="list">
      <li
        v-for="entry in filtered"
        :key="entry.id"
        class="row"
        style="grid-template-columns: 1fr auto auto"
      >
        <div>
          <strong>{{ entry.patientLastName }}</strong>
          <span class="meta">{{ formatShortDay(entry.performedAt) }} {{ formatTime(entry.performedAt) }} · {{ nameOf(entry.serviceTypeId) }}<template v-if="entry.quantity > 1"> × {{ entry.quantity }}</template></span>
        </div>
        <button
          class="icon-btn ghost"
          type="button"
          aria-label="Изменить"
          @click="edit(entry)"
        >
          <pencil :size="18" />
        </button>
        <button
          class="icon-btn ghost"
          type="button"
          aria-label="Удалить"
          @click="requestDelete(entry)"
        >
          <trash2 :size="18" />
        </button>
      </li>
    </ul>
    <p
      v-if="filtered.length === 0"
      class="muted"
    >
      Ничего не нашлось.
    </p>
    <service-entry-drawer
      v-model:open="drawerOpen"
      :entry="editing"
    />
    <confirm-dialog
      v-model:open="confirmOpen"
      title="Удалить запись?"
      :description="deleting ? `${deleting.patientLastName}, ${nameOf(deleting.serviceTypeId)}` : ''"
      @confirm="confirmDelete"
    />
  </section>
</template>

<script setup lang="ts">
import { useRoute } from 'vue-router'
import { Pencil, Trash2 } from '@lucide/vue'
import { computed, ref, shallowRef } from 'vue'
import { endOfMonth } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'

import PageHeader from '@/shared/ui/page-header.vue'
import ConfirmDialog from '@/shared/ui/confirm-dialog.vue'
import DateRangeField from '@/shared/ui/date-range-field.vue'
import ServiceEntryDrawer from '@/features/service-entry/service-entry-drawer.vue'
import { deleteEntry, useJournal } from '@/shared/state/journal'
import { currentMonthDate, formatShortDay, formatTime, isoMs, parseMonthParam, rangePeriod } from '@/shared/domain/dates'
import type { ServiceEntry } from '@/shared/db/types'

const journal = useJournal()
const route = useRoute()
const accountingLink = computed(() => ({
  name: 'accounting' as const,
  query: typeof route.query.month === 'string'
    ? { month: route.query.month }
    : {},
}))
const initial = parseMonthParam(route.query.month) ?? currentMonthDate()
const start = shallowRef<CalendarDate>(initial)
const end = shallowRef<CalendarDate>(endOfMonth(initial))
const whole = ref(!route.query.month)
const query = ref(typeof route.query.q === 'string'
  ? route.query.q
  : '')
const serviceId = ref(typeof route.query.service === 'string'
  ? route.query.service
  : '')
const drawerOpen = ref(false)
const editing = ref<ServiceEntry | null>(null)
const deleting = ref<ServiceEntry | null>(null)
const confirmOpen = ref(false)
const period = computed(() => rangePeriod(start.value, end.value))

const filtered = computed(() => {
  const needle = query.value.trim().toLocaleLowerCase('ru-RU')
  return journal.entries
    .filter((entry) => {
      if (serviceId.value && entry.serviceTypeId !== serviceId.value) return false
      if (needle && !entry.patientLastName.toLocaleLowerCase('ru-RU').includes(needle)) return false
      if (!whole.value) {
        const at = isoMs(entry.performedAt)
        if (at < period.value.startMs || at >= period.value.endMs) return false
      }
      return true
    })
    .sort((a, b) => isoMs(b.performedAt) - isoMs(a.performedAt))
})

function nameOf(id: string) {
  return journal.serviceTypes.find(item => item.id === id)?.name ?? 'Услуга'
}

function edit(entry: ServiceEntry) {
  editing.value = entry
  drawerOpen.value = true
}

function requestDelete(entry: ServiceEntry) {
  deleting.value = entry
  confirmOpen.value = true
}

async function confirmDelete() {
  const id = deleting.value?.id
  if (!id) return
  await deleteEntry(id)
  deleting.value = null
  confirmOpen.value = false
}
</script>

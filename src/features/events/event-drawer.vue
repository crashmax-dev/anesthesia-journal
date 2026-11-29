<template>
  <app-drawer
    v-model:open="open"
    :title="editing ? 'Событие' : 'Новое событие'"
    :description="formatDayLong(props.date)"
  >
    <label class="label">
      Название
      <input
        v-model="title"
        class="field"
        placeholder="Совещание, отпуск, обучение"
      >
    </label>
    <label class="check">
      <input
        v-model="allDay"
        type="checkbox"
      >
      Весь день
    </label>
    <date-time-fields
      v-model:date="date"
      v-model:time="time"
      :time-label="allDay ? 'Время не учитывается' : 'Время'"
    />
    <label class="label">
      Описание
      <textarea
        v-model="description"
        class="textarea"
      />
    </label>
    <color-swatches v-model="color" />
    <p
      v-if="error"
      class="error"
    >
      {{ error }}
    </p>
    <button
      class="btn btn-primary"
      type="button"
      :disabled="pending"
      @click="submit"
    >
      Сохранить
    </button>
    <button
      v-if="editing"
      class="btn btn-danger"
      type="button"
      @click="confirmDelete = true"
    >
      Удалить
    </button>
    <confirm-dialog
      v-model:open="confirmDelete"
      title="Удалить событие?"
      description="Смена и услуги за этот день не изменятся."
      @confirm="remove"
    />
  </app-drawer>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { Time, toCalendarDate } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'

import AppDrawer from '@/shared/ui/app-drawer.vue'
import ColorSwatches from '@/shared/ui/color-swatches.vue'
import ConfirmDialog from '@/shared/ui/confirm-dialog.vue'
import DateTimeFields from '@/shared/ui/date-time-fields.vue'
import { JournalError } from '@/shared/db/types'
import { deleteEvent, saveEvent } from '@/shared/state/journal'
import { firstIssue, NameSchema } from '@/shared/domain/schemas'
import { formatDayLong, fromIso, timeOf, toIso, zonedFromParts } from '@/shared/domain/dates'
import type { CalendarEvent } from '@/shared/db/types'

import * as v from 'valibot'

const props = defineProps<{ date: CalendarDate, event?: CalendarEvent | null }>()
const open = defineModel<boolean>('open', { required: true })
const title = ref('')
const description = ref('')
const color = ref('#f0d36a')
const allDay = ref(false)
const date = shallowRef<CalendarDate>(props.date)
const time = shallowRef<Time>(new Time(9, 0))
const error = ref('')
const pending = ref(false)
const confirmDelete = ref(false)
const editing = computed(() => props.event ?? null)

watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = ''
  if (props.event) {
    const moment = fromIso(props.event.startAt)
    title.value = props.event.title
    description.value = props.event.description
    color.value = props.event.color
    allDay.value = props.event.allDay
    date.value = toCalendarDate(moment)
    time.value = timeOf(moment)
    return
  }
  title.value = ''
  description.value = ''
  color.value = '#f0d36a'
  allDay.value = false
  date.value = props.date
  time.value = new Time(9, 0)
})

async function submit() {
  const parsed = v.safeParse(NameSchema, title.value)
  if (!parsed.success) {
    error.value = firstIssue(parsed, 'Введите название события')
    return
  }
  const start = allDay.value
    ? zonedFromParts(date.value, 0, 0)
    : zonedFromParts(date.value, time.value.hour, time.value.minute)
  const end = allDay.value
    ? zonedFromParts(date.value.add({ days: 1 }), 0, 0)
    : null
  pending.value = true
  error.value = ''
  try {
    await saveEvent({
      id: editing.value?.id,
      title: parsed.output,
      description: description.value,
      color: color.value,
      allDay: allDay.value,
      startAt: toIso(start),
      endAt: end
        ? toIso(end)
        : null,
    })
    open.value = false
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Не удалось сохранить событие'
  } finally {
    pending.value = false
  }
}

async function remove() {
  if (!editing.value) return
  await deleteEvent(editing.value.id)
  confirmDelete.value = false
  open.value = false
}
</script>

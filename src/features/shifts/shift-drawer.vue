<template>
  <app-drawer
    v-model:open="open"
    :title="editing ? 'Смена' : 'Новая смена'"
    :description="formatDayLong(date)"
  >
    <div class="choice-row">
      <button
        v-for="type in journal.shiftTypes"
        :key="type.id"
        type="button"
        class="choice"
        :data-active="shiftTypeId === type.id"
        @click="applyType(type.id)"
      >
        {{ type.name }}
      </button>
    </div>
    <label class="label">
      Название
      <input
        v-model="title"
        class="field"
      >
    </label>
    <color-swatches v-model="color" />
    <date-time-fields
      v-model:date="startDate"
      v-model:time="startTime"
      date-label="Дата начала"
      time-label="Время начала"
    />
    <date-time-fields
      v-model:date="endDate"
      v-model:time="endTime"
      date-label="Дата окончания"
      time-label="Время окончания"
    />
    <p
      v-if="endDate.compare(startDate) > 0"
      class="muted"
    >
      Смена переходит через полночь.
    </p>
    <template v-if="!editing">
      <label class="check">
        <input
          v-model="repeat"
          type="checkbox"
        >
        Каждую неделю
      </label>
      <label
        v-if="repeat"
        class="label"
      >
        Повторять до
        <input
          v-model="untilText"
          class="field"
          type="date"
        >
      </label>
    </template>
    <fieldset
      v-else-if="editing.seriesId"
      class="choice-row"
    >
      <legend class="muted">
        Что изменить
      </legend>
      <button
        type="button"
        class="choice"
        :data-active="scope === 'one'"
        @click="scope = 'one'"
      >
        Эта
      </button>
      <button
        type="button"
        class="choice"
        :data-active="scope === 'following'"
        @click="scope = 'following'"
      >
        Эта и следующие
      </button>
      <button
        type="button"
        class="choice"
        :data-active="scope === 'all'"
        @click="scope = 'all'"
      >
        Вся серия
      </button>
    </fieldset>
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
      title="Удалить смену?"
      description="Записи услуг в этот день останутся."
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
import { firstIssue, NameSchema } from '@/shared/domain/schemas'
import { deleteShift, saveShift, useJournal } from '@/shared/state/journal'
import { addMinutes, combineDateTime, formatDayLong, fromIso, parseDayParam, timeOf } from '@/shared/domain/dates'
import type { SeriesScope, Shift } from '@/shared/db/types'

import * as v from 'valibot'

const props = defineProps<{ date: CalendarDate, shift?: Shift | null }>()
const open = defineModel<boolean>('open', { required: true })
const journal = useJournal()
const shiftTypeId = ref('')
const title = ref('')
const color = ref('#5b8cff')
const startDate = shallowRef<CalendarDate>(props.date)
const endDate = shallowRef<CalendarDate>(props.date)
const startTime = shallowRef<Time>(new Time(8, 0))
const endTime = shallowRef<Time>(new Time(16, 0))
const repeat = ref(false)
const until = shallowRef<CalendarDate>(props.date)
const scope = ref<SeriesScope>('one')
const error = ref('')
const pending = ref(false)
const confirmDelete = ref(false)

const editing = computed(() => props.shift ?? null)

function applyType(id: string) {
  const type = journal.shiftTypes.find(item => item.id === id)
  if (!type) return
  shiftTypeId.value = type.id
  if (!editing.value) title.value = type.name
  color.value = type.color
  const end = addMinutes(startDate.value, startTime.value, type.defaultDurationMinutes)
  endDate.value = end.date
  endTime.value = end.time
}

const untilText = computed({
  get: () => until.value.toString(),
  set: (value: string) => {
    const parsed = parseDayParam(value)
    if (parsed) until.value = parsed
  },
})

watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = ''
  repeat.value = false
  scope.value = 'one'
  startDate.value = props.date
  until.value = props.date.add({ weeks: 4 })
  if (props.shift) {
    const start = fromIso(props.shift.startAt)
    const end = fromIso(props.shift.endAt)
    shiftTypeId.value = props.shift.shiftTypeId
    title.value = props.shift.title
    color.value = props.shift.color
    startDate.value = toCalendarDate(start)
    endDate.value = toCalendarDate(end)
    startTime.value = timeOf(start)
    endTime.value = timeOf(end)
    return
  }
  const first = journal.shiftTypes[0]
  startTime.value = new Time(8, 0)
  if (first) applyType(first.id)
})

async function submit() {
  const parsed = v.safeParse(NameSchema, title.value)
  if (!parsed.success) {
    error.value = firstIssue(parsed, 'Введите название смены')
    return
  }
  const interval = combineDateTime(
    { date: startDate.value, time: startTime.value },
    { date: endDate.value, time: endTime.value },
  )
  if (interval.minutes <= 0) {
    error.value = 'Окончание должно быть позже начала'
    return
  }
  pending.value = true
  error.value = ''
  try {
    await saveShift({
      shiftTypeId: shiftTypeId.value,
      title: parsed.output,
      color: color.value,
      startAt: interval.startAt,
      endAt: interval.endAt,
      repeatUntil: !editing.value && repeat.value
        ? until.value.toString()
        : null,
    }, editing.value?.id ?? null, scope.value)
    open.value = false
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Не удалось сохранить смену'
  } finally {
    pending.value = false
  }
}

async function remove() {
  if (!editing.value) return
  await deleteShift(editing.value.id, scope.value)
  confirmDelete.value = false
  open.value = false
}
</script>

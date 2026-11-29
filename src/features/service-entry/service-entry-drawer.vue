<template>
  <app-drawer
    v-model:open="open"
    :title="selected?.quantityMode === 'counter' ? 'Добавить осмотр' : 'Добавить услугу'"
    description="Фамилия и время сохранятся в журнал."
  >
    <label class="label">
      Услуга
      <select
        v-model="selectedId"
        class="select"
      >
        <option
          v-for="item in available"
          :key="item.id"
          :value="item.id"
        >
          {{ item.name }}
        </option>
      </select>
    </label>
    <label class="label">
      Фамилия пациента
      <input
        v-model="surname"
        class="field"
        autocomplete="off"
        placeholder="Иванов"
      >
    </label>
    <date-time-fields
      v-model:date="date"
      v-model:time="time"
    />
    <label
      v-if="selected?.quantityMode === 'counter'"
      class="label"
    >
      Количество осмотров
      <number-stepper v-model="quantity" />
    </label>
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
  </app-drawer>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { toCalendarDate } from '@internationalized/date'
import type { CalendarDate, Time } from '@internationalized/date'

import AppDrawer from '@/shared/ui/app-drawer.vue'
import NumberStepper from '@/shared/ui/number-stepper.vue'
import DateTimeFields from '@/shared/ui/date-time-fields.vue'
import { JournalError } from '@/shared/db/types'
import { saveEntry, useJournal } from '@/shared/state/journal'
import { firstIssue, SurnameSchema } from '@/shared/domain/schemas'
import { fromIso, nowParts, timeOf, toIso, zonedFromParts } from '@/shared/domain/dates'
import type { ServiceEntry } from '@/shared/db/types'

import * as v from 'valibot'

const props = defineProps<{ serviceTypeId?: string | null, entry?: ServiceEntry | null }>()
const open = defineModel<boolean>('open', { required: true })
const journal = useJournal()
const surname = ref('')
const quantity = ref(1)
const selectedId = ref('')
const date = shallowRef<CalendarDate>(nowParts().date)
const time = shallowRef<Time>(nowParts().time)
const error = ref('')
const pending = ref(false)

const available = computed(() => journal.serviceTypes.filter(item => !item.archived || item.id === selectedId.value))
const selected = computed(() => journal.serviceTypes.find(item => item.id === selectedId.value))

watch(open, (isOpen) => {
  if (!isOpen) return
  error.value = ''
  if (props.entry) {
    const moment = fromIso(props.entry.performedAt)
    date.value = toCalendarDate(moment)
    time.value = timeOf(moment)
    surname.value = props.entry.patientLastName
    quantity.value = props.entry.quantity
    selectedId.value = props.entry.serviceTypeId
    return
  }
  const now = nowParts()
  date.value = now.date
  time.value = now.time
  surname.value = ''
  quantity.value = 1
  selectedId.value = props.serviceTypeId || available.value[0]?.id || ''
})

async function submit() {
  const parsed = v.safeParse(SurnameSchema, surname.value)
  if (!parsed.success) {
    error.value = firstIssue(parsed, 'Введите фамилию')
    return
  }
  if (!selected.value) {
    error.value = 'Выберите услугу'
    return
  }
  pending.value = true
  error.value = ''
  try {
    await saveEntry({
      id: props.entry?.id,
      serviceTypeId: selected.value.id,
      patientLastName: parsed.output,
      quantity: quantity.value,
      performedAt: toIso(zonedFromParts(date.value, time.value.hour, time.value.minute)),
    })
    open.value = false
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Не удалось сохранить'
  } finally {
    pending.value = false
  }
}
</script>

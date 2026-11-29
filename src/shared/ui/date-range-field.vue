<template>
  <div class="date-range">
    <label class="label">
      С
      <input
        class="field"
        type="date"
        :max="end.toString()"
        :value="start.toString()"
        @change="onStart"
      >
    </label>
    <label class="label">
      По
      <input
        class="field"
        type="date"
        :min="start.toString()"
        :value="end.toString()"
        @change="onEnd"
      >
    </label>
  </div>
</template>

<script setup lang="ts">
import { parseDate } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'

const start = defineModel<CalendarDate>('start', { required: true })
const end = defineModel<CalendarDate>('end', { required: true })

function readDate(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.value) return null
  return parseDate(input.value)
}

function onStart(event: Event) {
  const input = event.target as HTMLInputElement
  const next = readDate(event)
  if (!next) {
    input.value = start.value.toString()
    return
  }
  start.value = next
  if (end.value.compare(next) < 0) end.value = next
}

function onEnd(event: Event) {
  const input = event.target as HTMLInputElement
  const next = readDate(event)
  if (!next) {
    input.value = end.value.toString()
    return
  }
  end.value = next
  if (start.value.compare(next) > 0) start.value = next
}
</script>

<template>
  <label class="label">
    {{ dateLabel || 'Дата' }}
    <input
      class="field"
      type="date"
      :value="date.toString()"
      @change="onDate"
    >
  </label>
  <div class="label">
    <span :id="timeCaptionId">{{ timeLabel || 'Время' }}</span>
    <div class="time-with">
      <time-field-root
        v-slot="{ segments }"
        v-model="time"
        locale="ru-RU"
        granularity="minute"
        class="segments"
        :class="{ 'is-disabled': timeDisabled }"
        :disabled="timeDisabled"
        :aria-labelledby="timeCaptionId"
      >
        <template
          v-for="(item, index) in segments"
          :key="index"
        >
          <time-field-input
            v-if="item.part !== 'literal'"
            :part="item.part"
          >
            {{ item.value }}
          </time-field-input>
          <span v-else>{{ item.value }}</span>
        </template>
      </time-field-root>
      <slot name="aside" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useId } from 'vue'
import { parseDate } from '@internationalized/date'
import { TimeFieldInput, TimeFieldRoot } from 'reka-ui'
import type { CalendarDate, Time } from '@internationalized/date'

defineProps<{ dateLabel?: string, timeLabel?: string, timeDisabled?: boolean }>()
const date = defineModel<CalendarDate>('date', { required: true })
const time = defineModel<Time>('time', { required: true })
const timeCaptionId = useId()

function onDate(event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (!value) return
  date.value = parseDate(value)
}
</script>

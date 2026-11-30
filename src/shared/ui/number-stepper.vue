<template>
  <number-field-root
    v-model="model"
    class="stepper"
    :min="min ?? 1"
    :max="max"
    :step="1"
    locale="ru-RU"
    :format-options="{ maximumFractionDigits: 0 }"
  >
    <number-field-decrement
      class="step-btn"
      aria-label="Меньше"
    >
      −
    </number-field-decrement>
    <number-field-input class="step-input" />
    <number-field-increment
      class="step-btn"
      aria-label="Больше"
    >
      +
    </number-field-increment>
  </number-field-root>
</template>

<script setup lang="ts">
import { NumberFieldDecrement, NumberFieldIncrement, NumberFieldInput, NumberFieldRoot } from 'reka-ui'

defineProps<{ min?: number, max?: number }>()
const model = defineModel<number>({ required: true })
</script>

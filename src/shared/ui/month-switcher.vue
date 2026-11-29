<template>
  <div class="month-switch">
    <button
      class="btn btn-ghost"
      type="button"
      aria-label="Предыдущий месяц"
      @click="emit('shift', -1)"
    >
      <chevron-left :size="18" />
    </button>
    <strong>{{ formatMonth(month) }}</strong>
    <button
      class="btn btn-ghost"
      type="button"
      aria-label="Следующий месяц"
      @click="emit('shift', 1)"
    >
      <chevron-right :size="18" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { ChevronLeft, ChevronRight } from '@lucide/vue'

import { formatMonth } from '@/shared/domain/dates'
import type { DayParts } from '@/shared/domain/dates'

defineProps<{ month: DayParts }>()
const emit = defineEmits<{ shift: [delta: number] }>()
</script>

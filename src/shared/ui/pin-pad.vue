<template>
  <div>
    <div
      class="pin-dots"
      aria-hidden="true"
    >
      <span
        v-for="index in length"
        :key="index"
        :data-on="index <= pin.length"
      />
    </div>
    <div class="pad">
      <button
        v-for="digit in digits"
        :key="digit"
        class="pad-key"
        type="button"
        :disabled="disabled"
        @click="press(digit)"
      >
        {{ digit }}
      </button>
      <span />
      <button
        class="pad-key"
        type="button"
        :disabled="disabled"
        @click="press('0')"
      >
        0
      </button>
      <button
        class="pad-key"
        type="button"
        aria-label="Стереть"
        :disabled="disabled"
        @click="press('back')"
      >
        <delete :size="22" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue'
import { Delete } from '@lucide/vue'

import type { PinLength } from '@/shared/db/types'

const props = defineProps<{ length: PinLength, disabled?: boolean }>()
const pin = defineModel<string>({ required: true })
const emit = defineEmits<{ submit: [] }>()
const digits = [
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
]
let buffer = pin.value
watch(pin, (value) => {
  buffer = value
})

function press(key: string) {
  if (props.disabled) return
  if (key === 'back') {
    buffer = buffer.slice(0, -1)
    pin.value = buffer
    return
  }
  if (buffer.length >= props.length) return
  buffer += key
  pin.value = buffer
  if (buffer.length === props.length) emit('submit')
}
</script>

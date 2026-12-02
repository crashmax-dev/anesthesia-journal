<template>
  <div ref="root">
    <p
      class="sr-only"
      aria-live="polite"
    >
      Введено {{ pin.length }} из {{ length }}
    </p>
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
import { Delete } from '@lucide/vue'
import { onMounted, onUnmounted, useTemplateRef, watch } from 'vue'

import type { PinLength } from '@/shared/db/types'

const props = defineProps<{ length: PinLength, disabled?: boolean }>()
const pin = defineModel<string>({ required: true })
const emit = defineEmits<{ submit: [] }>()
const root = useTemplateRef('root')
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

function typingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

function padVisible() {
  const el = root.value
  if (!el || el.getClientRects().length === 0) return false
  return !el.closest('[data-state="closed"]')
}

function onKey(event: KeyboardEvent) {
  if (props.disabled || !padVisible() || typingTarget(event.target)) return
  if (event.key === 'Backspace') {
    event.preventDefault()
    press('back')
    return
  }
  if (/^\d$/.test(event.key)) {
    event.preventDefault()
    press(event.key)
  }
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

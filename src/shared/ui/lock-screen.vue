<template>
  <section class="lock-screen">
    <div style="width: 100%">
      <p
        v-if="error"
        class="error"
        style="text-align: center"
      >
        {{ error }}
      </p>
      <p
        v-else
        class="lead"
        style="text-align: center;"
      >
        Введите PIN-код
      </p>
      <pin-pad
        v-model="pin"
        :length="journal.pinLength ?? 4"
        :disabled="pending"
        @submit="submit"
      />
    </div>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import PinPad from '@/shared/ui/pin-pad.vue'
import { JournalError } from '@/shared/db/types'
import { unlock, useJournal } from '@/shared/state/journal'
import { firstIssue, PinSchema } from '@/shared/domain/schemas'

import * as v from 'valibot'

const journal = useJournal()
const pin = ref('')
const error = ref('')
const pending = ref(false)

async function submit() {
  const parsed = v.safeParse(PinSchema, pin.value)
  if (!parsed.success) {
    error.value = firstIssue(parsed, 'PIN — 4 или 6 цифр')
    return
  }
  pending.value = true
  try {
    await unlock(parsed.output)
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Неверный PIN'
    pin.value = ''
  } finally {
    pending.value = false
  }
}
</script>

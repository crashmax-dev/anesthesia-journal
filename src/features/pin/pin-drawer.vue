<template>
  <app-drawer
    v-model:open="open"
    :title="title"
    :description="prompt"
  >
    <div
      v-if="stage === 'choose'"
      class="split"
    >
      <button
        class="btn"
        type="button"
        @click="begin('old')"
      >
        Сменить
      </button>
      <button
        class="btn btn-danger"
        type="button"
        @click="begin('disable')"
      >
        Выключить
      </button>
    </div>
    <template v-else>
      <div
        v-if="showLength"
        class="segmented"
      >
        <button
          type="button"
          :data-active="length === 4"
          @click="pickLength(4)"
        >
          4 цифры
        </button>
        <button
          type="button"
          :data-active="length === 6"
          @click="pickLength(6)"
        >
          6 цифр
        </button>
      </div>
      <pin-pad
        v-model="pin"
        :length="entryLength"
        :disabled="pending"
        @submit="submit"
      />
      <p
        v-if="pending"
        class="muted"
      >
        Проверяю PIN…
      </p>
    </template>
    <p
      v-if="error"
      class="error"
    >
      {{ error }}
    </p>
  </app-drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import PinPad from '@/shared/ui/pin-pad.vue'
import AppDrawer from '@/shared/ui/app-drawer.vue'
import { JournalError } from '@/shared/db/types'
import { changePin, checkPin, disablePin, enablePin, useJournal } from '@/shared/state/journal'
import type { PinLength } from '@/shared/db/types'

type Stage = 'create' | 'create-repeat' | 'choose' | 'disable' | 'old' | 'fresh' | 'fresh-repeat'

const open = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ done: [message: string] }>()
const journal = useJournal()
const stage = ref<Stage>('create')
const length = ref<PinLength>(4)
const pin = ref('')
const draft = ref('')
const nextPin = ref('')
const error = ref('')
const pending = ref(false)

const storedLength = computed<PinLength>(() => journal.pinLength ?? 4)
const entryLength = computed<PinLength>(() => {
  if (stage.value === 'disable' || stage.value === 'old') return storedLength.value
  return length.value
})
const showLength = computed(() => stage.value === 'create' || stage.value === 'fresh')
const title = computed(() => {
  if (stage.value === 'disable') return 'Выключить PIN'
  if (stage.value === 'old' || stage.value === 'fresh' || stage.value === 'fresh-repeat') return 'Сменить PIN'
  if (stage.value === 'choose') return 'Блокировка PIN'
  return 'Включить PIN'
})
const prompt = computed(() => {
  if (stage.value === 'create') return 'Придумайте PIN. Журнал будет зашифрован на этом устройстве.'
  if (stage.value === 'create-repeat' || stage.value === 'fresh-repeat') return 'Повторите PIN'
  if (stage.value === 'disable') return 'Текущий PIN, чтобы снять шифрование'
  if (stage.value === 'old') return 'Текущий PIN'
  if (stage.value === 'fresh') return 'Новый PIN'
  return 'Журнал зашифрован. Без PIN и без копии данные не восстановить.'
})

watch(open, (value) => {
  if (!value) return
  pin.value = ''
  draft.value = ''
  nextPin.value = ''
  error.value = ''
  pending.value = false
  length.value = storedLength.value
  stage.value = journal.pinEnabled ? 'choose' : 'create'
})

function begin(next: 'old' | 'disable') {
  error.value = ''
  pin.value = ''
  stage.value = next
}

function pickLength(next: PinLength) {
  if (pending.value) return
  length.value = next
  pin.value = ''
}

function finish(message: string) {
  emit('done', message)
  open.value = false
}

async function submit() {
  const value = pin.value
  if (value.length !== entryLength.value || pending.value) return
  error.value = ''
  if (stage.value === 'create') {
    draft.value = value
    pin.value = ''
    stage.value = 'create-repeat'
    return
  }
  if (stage.value === 'create-repeat' && value !== draft.value) {
    error.value = 'PIN не совпал'
    pin.value = ''
    stage.value = 'create'
    return
  }
  if (stage.value === 'fresh') {
    nextPin.value = value
    pin.value = ''
    stage.value = 'fresh-repeat'
    return
  }
  if (stage.value === 'fresh-repeat' && value !== nextPin.value) {
    error.value = 'Новый PIN не совпал'
    pin.value = ''
    stage.value = 'fresh'
    return
  }
  pending.value = true
  try {
    if (stage.value === 'create-repeat') {
      await enablePin(value)
      finish('Журнал зашифрован.')
      return
    }
    if (stage.value === 'disable') {
      await disablePin(value)
      finish('Шифрование снято. Записи лежат на устройстве открыто.')
      return
    }
    if (stage.value === 'old') {
      await checkPin(value)
      draft.value = value
      pin.value = ''
      length.value = storedLength.value
      stage.value = 'fresh'
      return
    }
    await changePin(draft.value, value)
    finish('PIN изменен, журнал перешифрован.')
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Не получилось'
    pin.value = ''
    if (stage.value === 'fresh-repeat') stage.value = 'fresh'
  } finally {
    pending.value = false
  }
}
</script>

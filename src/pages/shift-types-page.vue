<template>
  <section>
    <page-header
      title="Типы смен"
      :parents="[{ label: 'Настройки', to: { name: 'more' } }]"
    />
    <button
      class="btn btn-primary btn-block"
      type="button"
      style="margin-top: 16px"
      @click="openCreate"
    >
      <plus :size="18" /> Добавить
    </button>
    <ul class="list">
      <li
        v-for="type in journal.shiftTypes"
        :key="type.id"
      >
        <button
          class="row catalog-row"
          type="button"
          @click="openEdit(type)"
        >
          <span
            class="swatch"
            :style="{ background: type.color }"
          />
          <span>
            <strong>{{ type.name }}</strong>
            <span class="meta">{{ type.defaultDurationMinutes / 60 }} ч</span>
          </span>
          <span class="muted">Изменить</span>
        </button>
      </li>
    </ul>
    <app-drawer
      v-model:open="open"
      :title="editing ? 'Тип смены' : 'Новый тип'"
      description="Название, длительность и цвет."
    >
      <label class="label">
        Название
        <input
          v-model="name"
          class="field"
        >
      </label>
      <label class="label">
        Часы
        <number-stepper v-model="hours" />
      </label>
      <color-swatches v-model="color" />
      <p
        v-if="error"
        class="error"
      >
        {{ error }}
      </p>
      <button
        class="btn btn-primary btn-block"
        type="button"
        @click="submit"
      >
        Сохранить
      </button>
      <button
        v-if="editing"
        class="btn btn-danger btn-block"
        type="button"
        @click="confirmDelete = true"
      >
        Удалить
      </button>
    </app-drawer>
    <confirm-dialog
      v-model:open="confirmDelete"
      title="Удалить тип смены?"
      description="Если этот тип уже стоит в календаре, удаление не пройдет."
      @confirm="remove"
    />
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Plus } from '@lucide/vue'

import AppDrawer from '@/shared/ui/app-drawer.vue'
import PageHeader from '@/shared/ui/page-header.vue'
import ColorSwatches from '@/shared/ui/color-swatches.vue'
import ConfirmDialog from '@/shared/ui/confirm-dialog.vue'
import NumberStepper from '@/shared/ui/number-stepper.vue'
import { PALETTE } from '@/shared/db/defaults'
import { JournalError } from '@/shared/db/types'
import { deleteShiftType, saveShiftType, useJournal } from '@/shared/state/journal'
import type { ShiftType } from '@/shared/db/types'

const journal = useJournal()
const open = ref(false)
const confirmDelete = ref(false)
const name = ref('')
const color = ref(PALETTE[1] ?? '#5b8cff')
const hours = ref(8)
const editing = ref<string | null>(null)
const error = ref('')

function openCreate() {
  editing.value = null
  name.value = ''
  color.value = PALETTE[1] ?? '#5b8cff'
  hours.value = 8
  error.value = ''
  open.value = true
}

function openEdit(type: ShiftType) {
  editing.value = type.id
  name.value = type.name
  color.value = type.color
  hours.value = Math.max(1, Math.round(type.defaultDurationMinutes / 60))
  error.value = ''
  open.value = true
}

async function submit() {
  error.value = ''
  try {
    await saveShiftType({
      id: editing.value ?? undefined,
      name: name.value,
      color: color.value,
      defaultDurationMinutes: hours.value * 60,
    })
    open.value = false
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Не удалось сохранить'
  }
}

async function remove() {
  if (!editing.value) return
  try {
    await deleteShiftType(editing.value)
    confirmDelete.value = false
    open.value = false
  } catch (reason) {
    error.value = reason instanceof JournalError
      ? reason.message
      : 'Нельзя удалить'
    confirmDelete.value = false
  }
}
</script>

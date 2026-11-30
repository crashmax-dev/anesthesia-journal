<template>
  <section>
    <page-header
      title="Типы смен"
      :parents="[{ label: 'Настройки', to: { name: 'more' } }]"
    />
    <button
      class="btn btn-primary btn-block below"
      type="button"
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
            <span class="meta">{{ formatMinutes(type.defaultDurationMinutes) }}</span>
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
        Время работы
        <input
          v-model="durationText"
          class="field"
          placeholder="8:30"
          autocomplete="off"
        >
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
import { PALETTE } from '@/shared/ui/palette'
import { formatMinutes } from '@/shared/domain/dates'
import { journalErrorMessage } from '@/shared/domain/error'
import { deleteShiftType, saveShiftType, useJournal } from '@/shared/state/journal'
import type { ShiftType } from '@/shared/db/types'

const journal = useJournal()
const open = ref(false)
const confirmDelete = ref(false)
const name = ref('')
const color = ref(PALETTE[1] ?? '#5b8cff')
const durationText = ref('8:00')
const editing = ref<string | null>(null)
const error = ref('')

function openCreate() {
  editing.value = null
  name.value = ''
  color.value = PALETTE[1] ?? '#5b8cff'
  durationText.value = '8:00'
  error.value = ''
  open.value = true
}

function openEdit(type: ShiftType) {
  editing.value = type.id
  name.value = type.name
  color.value = type.color
  durationText.value = formatDuration(type.defaultDurationMinutes)
  error.value = ''
  open.value = true
}

function formatDuration(total: number) {
  const hours = Math.floor(total / 60)
  const minutes = total % 60
  return `${hours}:${String(minutes).padStart(2, '0')}`
}

function parseDuration(value: string) {
  const match = /^(\d{1,2})(?::(\d{1,2}))?$/.exec(value.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = match[2]
    ? Number(match[2])
    : 0
  if (minutes > 59) return null
  return hours * 60 + minutes
}

async function submit() {
  error.value = ''
  const duration = parseDuration(durationText.value)
  if (duration === null) {
    error.value = 'Введите время как 8:30'
    return
  }
  try {
    await saveShiftType({
      id: editing.value ?? undefined,
      name: name.value,
      color: color.value,
      defaultDurationMinutes: duration,
    })
    open.value = false
  } catch (reason) {
    error.value = journalErrorMessage(reason, 'Не удалось сохранить')
  }
}

async function remove() {
  if (!editing.value) return
  try {
    await deleteShiftType(editing.value)
    confirmDelete.value = false
    open.value = false
  } catch (reason) {
    error.value = journalErrorMessage(reason, 'Нельзя удалить')
    confirmDelete.value = false
  }
}
</script>

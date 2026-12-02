<template>
  <section>
    <page-header
      title="Услуги"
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
        v-for="service in journal.serviceTypes"
        :key="service.id"
      >
        <button
          class="row catalog-row"
          type="button"
          @click="openEdit(service)"
        >
          <span
            class="swatch"
            :style="{ background: service.color }"
          />
          <span>
            <strong :style="{ color: service.archived ? 'var(--muted)' : 'inherit' }">{{ service.name }}</strong>
            <span class="meta">{{ service.quantityMode === 'counter' ? 'Со счетчиком' : 'По одной' }}</span>
          </span>
          <span class="muted">{{ service.archived ? 'Архив' : 'Изменить' }}</span>
        </button>
      </li>
    </ul>
    <app-drawer
      v-model:open="open"
      :title="editing ? 'Услуга' : 'Новая услуга'"
      description="Название, цвет и способ учета."
    >
      <label class="label">
        Название
        <input
          v-model="name"
          class="field"
        >
      </label>
      <div class="segmented">
        <button
          type="button"
          :data-active="quantityMode === 'single'"
          :aria-pressed="quantityMode === 'single'"
          @click="quantityMode = 'single'"
        >
          Одна запись
        </button>
        <button
          type="button"
          :data-active="quantityMode === 'counter'"
          :aria-pressed="quantityMode === 'counter'"
          @click="quantityMode = 'counter'"
        >
          Счетчик
        </button>
      </div>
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
      <div
        v-if="editing"
        class="split"
      >
        <button
          class="btn"
          type="button"
          @click="toggleArchive"
        >
          {{ current?.archived ? 'Вернуть' : 'В архив' }}
        </button>
        <button
          class="btn btn-danger"
          type="button"
          @click="confirmDelete = true"
        >
          Удалить
        </button>
      </div>
    </app-drawer>
    <confirm-dialog
      v-model:open="confirmDelete"
      title="Удалить услугу?"
      description="Если по ней уже есть записи, удаление не пройдет. Такую услугу можно архивировать."
      @confirm="remove"
    />
  </section>
</template>

<script setup lang="ts">
import { Plus } from '@lucide/vue'
import { computed, ref } from 'vue'

import AppDrawer from '@/shared/ui/app-drawer.vue'
import PageHeader from '@/shared/ui/page-header.vue'
import ColorSwatches from '@/shared/ui/color-swatches.vue'
import ConfirmDialog from '@/shared/ui/confirm-dialog.vue'
import { PALETTE } from '@/shared/ui/palette'
import { journalErrorMessage } from '@/shared/domain/error'
import { archiveServiceType, deleteServiceType, saveServiceType, useJournal } from '@/shared/state/journal'
import type { QuantityMode, ServiceType } from '@/shared/db/types'

const journal = useJournal()
const open = ref(false)
const confirmDelete = ref(false)
const name = ref('')
const color = ref(PALETTE[0] ?? '#7c5cff')
const quantityMode = ref<QuantityMode>('single')
const editing = ref<string | null>(null)
const error = ref('')
const current = computed(() => journal.serviceTypes.find(item => item.id === editing.value) ?? null)

function openCreate() {
  editing.value = null
  name.value = ''
  color.value = PALETTE[0] ?? '#7c5cff'
  quantityMode.value = 'single'
  error.value = ''
  open.value = true
}

function openEdit(service: ServiceType) {
  editing.value = service.id
  name.value = service.name
  color.value = service.color
  quantityMode.value = service.quantityMode
  error.value = ''
  open.value = true
}

async function submit() {
  error.value = ''
  try {
    await saveServiceType({
      id: editing.value ?? undefined,
      name: name.value,
      color: color.value,
      quantityMode: quantityMode.value,
    })
    open.value = false
  } catch (reason) {
    error.value = journalErrorMessage(reason, 'Не удалось сохранить')
  }
}

function toggleArchive() {
  if (current.value) void archiveServiceType(current.value.id, !current.value.archived)
}

async function remove() {
  if (!editing.value) return
  try {
    await deleteServiceType(editing.value)
    confirmDelete.value = false
    open.value = false
  } catch (reason) {
    error.value = journalErrorMessage(reason, 'Нельзя удалить')
    confirmDelete.value = false
  }
}
</script>

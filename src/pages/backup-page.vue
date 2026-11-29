<template>
  <section>
    <page-header
      title="Копия"
      :parents="[{ label: 'Настройки', to: { name: 'more' } }]"
    />
    <p class="lead">
      На iPhone система может удалить данные редко открываемого приложения с экрана «Домой». Храните файл копии отдельно.
    </p>
    <button
      class="btn btn-primary"
      type="button"
      style="margin-top: 16px"
      @click="saveCopy"
    >
      Скачать резервную копию
    </button>
    <label
      class="label"
      style="margin-top: 16px"
    >
      Восстановить из файла
      <input
        class="field"
        type="file"
        accept="application/json,.json"
        @change="onFile"
      >
    </label>
    <div
      v-if="pendingFile?.encrypted && !preview"
      class="stack"
      style="margin-top: 12px"
    >
      <p class="muted">
        Копия зашифрована. Введите ее PIN-код.
      </p>
      <pin-pad
        v-model="pin"
        :length="backupPinLength"
        :disabled="pinPending"
        @submit="unlockPreview"
      />
    </div>
    <article
      v-if="preview"
      class="card"
      style="margin-top: 12px"
    >
      <p>Услуг: {{ preview.entries.length }}</p>
      <p>Смен: {{ preview.shifts.length }}</p>
      <p>Событий: {{ preview.events.length }}</p>
      <button
        class="btn btn-danger"
        type="button"
        @click="confirmOpen = true"
      >
        Заменить журнал
      </button>
    </article>
    <article
      v-if="confirmOpen"
      class="card"
      style="margin-top: 12px"
    >
      <p>Текущие записи будут заменены. Это нельзя отменить без другой копии.</p>
      <div class="split">
        <button
          class="btn"
          type="button"
          @click="confirmOpen = false"
        >
          Отмена
        </button>
        <button
          class="btn btn-danger"
          type="button"
          @click="restore"
        >
          Заменить
        </button>
      </div>
    </article>
    <h2
      class="page-title"
      style="font-size: 1.6rem; margin-top: 28px"
    >
      Экспорт
    </h2>
    <date-range-field
      v-model:start="start"
      v-model:end="end"
    />
    <div
      class="split"
      style="margin-top: 12px"
    >
      <button
        class="btn"
        type="button"
        @click="exportCsv"
      >
        CSV
      </button>
      <button
        class="btn"
        type="button"
        @click="exportXlsx"
      >
        XLSX
      </button>
      <button
        class="btn"
        type="button"
        @click="exportPdf"
      >
        PDF
      </button>
    </div>
    <p
      v-if="error"
      class="error"
    >
      {{ error }}
    </p>
    <p
      v-if="notice"
      class="muted"
    >
      {{ notice }}
    </p>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { endOfMonth } from '@internationalized/date'
import type { CalendarDate } from '@internationalized/date'

import PinPad from '@/shared/ui/pin-pad.vue'
import PageHeader from '@/shared/ui/page-header.vue'
import DateRangeField from '@/shared/ui/date-range-field.vue'
import { JournalError } from '@/shared/db/types'
import { buildReport } from '@/shared/domain/stats'
import { readEncryptedBackup, useJournal } from '@/shared/state/journal'
import { currentMonthDate, formatMinutes, rangePeriod } from '@/shared/domain/dates'
import { downloadCsv, downloadPdf, downloadXlsx, rowsForPeriod } from '@/features/export/export-report'
import { downloadBackup, parseBackup, payloadFromPlain, restoreEncrypted, restorePlain } from '@/features/backup/backup'
import type { JournalPayload } from '@/shared/db/types'
import type { BackupFile } from '@/shared/domain/schemas'

const journal = useJournal()
const start = shallowRef<CalendarDate>(currentMonthDate())
const end = shallowRef<CalendarDate>(endOfMonth(currentMonthDate()))
const error = ref('')
const notice = ref('')
const pendingFile = ref<BackupFile | null>(null)
const preview = ref<JournalPayload | null>(null)
const pin = ref('')
const pinPending = ref(false)
const backupPinLength = computed(() => pendingFile.value?.encrypted
  ? pendingFile.value.pinLength ?? 4
  : 4)
const confirmOpen = ref(false)

const period = computed(() => rangePeriod(start.value, end.value))
const names = computed(() => new Map(journal.serviceTypes.map(item => [item.id, item.name])))

function fail(reason: unknown) {
  error.value = reason instanceof JournalError
    ? reason.message
    : 'Не получилось'
}

async function saveCopy() {
  error.value = ''
  try {
    await downloadBackup()
    notice.value = 'Файл копии скачан.'
  } catch (reason) {
    fail(reason)
  }
}

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  error.value = ''
  notice.value = ''
  preview.value = null
  pendingFile.value = null
  try {
    const parsed = parseBackup(JSON.parse(await file.text()))
    pendingFile.value = parsed
    if (!parsed.encrypted) preview.value = payloadFromPlain(parsed)
  } catch (reason) {
    fail(reason)
  }
}

async function unlockPreview() {
  const file = pendingFile.value
  if (!file || !file.encrypted || pinPending.value) return
  pinPending.value = true
  try {
    const opened = await readEncryptedBackup(pin.value, file)
    preview.value = opened.payload
    error.value = ''
  } catch (reason) {
    pin.value = ''
    fail(reason)
  } finally {
    pinPending.value = false
  }
}

async function restore() {
  const file = pendingFile.value
  if (!file || !preview.value) return
  try {
    if (file.encrypted) await restoreEncrypted(file, pin.value)
    else await restorePlain(file)
    notice.value = 'Журнал заменен копией.'
    confirmOpen.value = false
    pendingFile.value = null
    preview.value = null
  } catch (reason) {
    fail(reason)
  }
}

async function exportCsv() {
  const rows = rowsForPeriod(journal.entries, names.value, period.value)
  downloadCsv(rows, 'uslugi.csv')
}

async function exportXlsx() {
  const rows = rowsForPeriod(journal.entries, names.value, period.value)
  await downloadXlsx({
    rows,
    shifts: journal.shifts,
    events: journal.events,
    period: period.value,
    filename: 'zhurnal.xlsx',
  })
}

async function exportPdf() {
  const report = buildReport(journal, period.value)
  const lines = [
    ...report.services.map(item => `${item.name}: ${item.total}`),
    `Смен: ${report.shiftCount}`,
    `Часы: ${formatMinutes(report.minutes)}`,
    `Дни без смен: ${report.daysOff}`,
  ]
  await downloadPdf('Журнал анестезиолога', lines, 'otchet.pdf')
}
</script>

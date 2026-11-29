import { reactive } from 'vue'
import { liveQuery } from 'dexie'

import { db } from '@/shared/db/db'
import { createId } from '@/shared/id'
import { applyTheme } from '@/shared/state/theme'
import { parseJournalPayload } from '@/shared/domain/schemas'
import { defaultServiceTypes, defaultShiftTypes } from '@/shared/db/defaults'
import { base64ToBytes, bytesToBase64, randomBytes } from '@/shared/crypto/bytes'
import { decryptJson, deriveKey, encryptJson } from '@/shared/crypto/journal-crypto'
import { JournalError, KDF_ITERATIONS, SETTINGS_ID, VAULT_ID } from '@/shared/db/types'
import { assertNoOverlap, durationMinutes, expandWeekly, retimeShift } from '@/shared/domain/shifts'
import type { ShiftDraft } from '@/shared/domain/shifts'
import type {
  CalendarEvent,
  JournalPayload,
  PinLength,
  QuantityMode,
  SeriesScope,
  ServiceEntry,
  ServiceType,
  SettingsRecord,
  Shift,
  ShiftType,
  ThemeName,
} from '@/shared/db/types'

interface Snapshot {
  settings: SettingsRecord
  plain: JournalPayload
  vault: { iv: string, ciphertext: string } | null
}

const state = reactive({
  ready: false,
  locked: false,
  pinEnabled: false,
  pinLength: null as PinLength | null,
  theme: 'dark' as ThemeName,
  error: '',
  serviceTypes: [] as ServiceType[],
  entries: [] as ServiceEntry[],
  shiftTypes: [] as ShiftType[],
  shifts: [] as Shift[],
  events: [] as CalendarEvent[],
})

let sessionKey: Uint8Array | null = null
let queue: Promise<void> = Promise.resolve()
let started = false

function snapshot(): JournalPayload {
  return {
    version: 1,
    serviceTypes: state.serviceTypes.map(item => ({ ...item })),
    entries: state.entries.map(item => ({ ...item })),
    shiftTypes: state.shiftTypes.map(item => ({ ...item })),
    shifts: state.shifts.map(item => ({ ...item })),
    events: state.events.map(item => ({ ...item })),
  }
}

function applyPayload(payload: JournalPayload) {
  state.serviceTypes = payload.serviceTypes.slice().sort((a, b) => a.sortOrder - b.sortOrder)
  state.entries = payload.entries.slice()
  state.shiftTypes = payload.shiftTypes.slice().sort((a, b) => a.defaultDurationMinutes - b.defaultDurationMinutes || a.name.localeCompare(b.name, 'ru'))
  state.shifts = payload.shifts.slice()
  state.events = payload.events.slice()
}

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.then(() => {}, () => {})
  return run
}

function assertOpen() {
  if (state.locked || (state.pinEnabled && !sessionKey)) throw new JournalError('Журнал заблокирован')
}

async function loadSnapshot(): Promise<Snapshot> {
  let settings = await db.settings.get(SETTINGS_ID)
  if (!settings) {
    const vault = await db.vault.get(VAULT_ID)
    const typeCount = await db.serviceTypes.count()
    settings = {
      id: SETTINGS_ID,
      theme: 'dark',
      pinEnabled: false,
      pinLength: null,
      salt: null,
      iterations: null,
    }
    await db.settings.add(settings)
    if (!vault && typeCount === 0) {
      await db.serviceTypes.bulkAdd(defaultServiceTypes())
      await db.shiftTypes.bulkAdd(defaultShiftTypes())
    }
  }
  const [serviceTypes, entries, shiftTypes, shifts, events, vault] = await Promise.all([
    db.serviceTypes.toArray(),
    db.entries.toArray(),
    db.shiftTypes.toArray(),
    db.shifts.toArray(),
    db.events.toArray(),
    db.vault.get(VAULT_ID),
  ])
  return {
    settings,
    plain: {
      version: 1,
      serviceTypes,
      entries,
      shiftTypes,
      shifts,
      events,
    },
    vault: vault
      ? { iv: vault.iv, ciphertext: vault.ciphertext }
      : null,
  }
}

async function writePlain(payload: JournalPayload) {
  await db.transaction('rw', [
    db.serviceTypes,
    db.entries,
    db.shiftTypes,
    db.shifts,
    db.events,
    db.vault,
  ], async () => {
    await Promise.all([
      db.serviceTypes.clear(),
      db.entries.clear(),
      db.shiftTypes.clear(),
      db.shifts.clear(),
      db.events.clear(),
      db.vault.clear(),
    ])
    await Promise.all([
      db.serviceTypes.bulkAdd(payload.serviceTypes),
      db.entries.bulkAdd(payload.entries),
      db.shiftTypes.bulkAdd(payload.shiftTypes),
      db.shifts.bulkAdd(payload.shifts),
      db.events.bulkAdd(payload.events),
    ])
  })
}

async function writeVault(payload: JournalPayload, key: Uint8Array) {
  const encrypted = encryptJson(payload, key)
  await db.transaction('rw', [
    db.serviceTypes,
    db.entries,
    db.shiftTypes,
    db.shifts,
    db.events,
    db.vault,
  ], async () => {
    await Promise.all([
      db.serviceTypes.clear(),
      db.entries.clear(),
      db.shiftTypes.clear(),
      db.shifts.clear(),
      db.events.clear(),
    ])
    await db.vault.put({ id: VAULT_ID, ...encrypted })
  })
}

async function persist() {
  const payload = snapshot()
  if (state.pinEnabled) {
    if (!sessionKey) throw new JournalError('Журнал заблокирован')
    await writeVault(payload, sessionKey)
    return
  }
  await writePlain(payload)
}

function asPinLength(pin: string): PinLength {
  if (pin.length === 4 || pin.length === 6) return pin.length
  throw new JournalError('PIN — 4 или 6 цифр')
}

async function settingsKey(pin: string): Promise<Uint8Array> {
  const settings = await db.settings.get(SETTINGS_ID)
  if (!settings?.pinEnabled || !settings.salt || !settings.iterations) throw new JournalError('Настройка PIN-кода не настроена')
  return deriveKey(pin, base64ToBytes(settings.salt), settings.iterations)
}

function assertShiftDuration(startAt: string, endAt: string) {
  const minutes = durationMinutes(startAt, endAt)
  if (minutes <= 0 || minutes > 48 * 60) throw new JournalError('Длительность смены должна быть от 1 минуты до 48 часов')
}

export function useJournal() {
  return state
}

export function initJournal() {
  if (started) return
  started = true
  let hydrated = false
  liveQuery(loadSnapshot).subscribe({
    next(snapshotValue) {
      if (hydrated) return
      hydrated = true
      state.theme = snapshotValue.settings.theme
      state.pinEnabled = snapshotValue.settings.pinEnabled
      state.pinLength = snapshotValue.settings.pinLength ?? (snapshotValue.settings.pinEnabled ? 4 : null)
      applyTheme(snapshotValue.settings.theme)
      if (!snapshotValue.settings.pinEnabled) {
        applyPayload(snapshotValue.plain)
        state.locked = false
      } else {
        state.locked = true
      }
      state.ready = true
    },
    error() {
      state.error = 'Не удалось открыть локальную базу'
      state.ready = true
    },
  })
}

export function unlock(pin: string) {
  return enqueue(async () => {
    const settings = await db.settings.get(SETTINGS_ID)
    const vault = await db.vault.get(VAULT_ID)
    if (!settings?.pinEnabled || !settings.salt || !settings.iterations || !vault) throw new JournalError('Настройка PIN-кода не настроена')
    try {
      const key = await deriveKey(pin, base64ToBytes(settings.salt), settings.iterations)
      const payload = parseJournalPayload(decryptJson(vault.iv, vault.ciphertext, key))
      sessionKey = key
      applyPayload(payload)
      state.locked = false
      state.pinEnabled = true
    } catch (error) {
      if (error instanceof JournalError) throw error
      throw new JournalError('Неверный PIN-код')
    }
  })
}

export function lock() {
  if (!state.pinEnabled || state.locked) return Promise.resolve()
  return enqueue(async () => {
    if (!state.pinEnabled || state.locked) return
    sessionKey = null
    state.serviceTypes = []
    state.entries = []
    state.shiftTypes = []
    state.shifts = []
    state.events = []
    state.locked = true
  })
}

export function checkPin(pin: string) {
  return enqueue(async () => {
    const key = await settingsKey(pin)
    const vault = await db.vault.get(VAULT_ID)
    if (!vault) throw new JournalError('Зашифрованный журнал не найден')
    try {
      parseJournalPayload(decryptJson(vault.iv, vault.ciphertext, key))
    } catch {
      throw new JournalError('Неверный PIN-код')
    }
  })
}

export function enablePin(pin: string) {
  return enqueue(async () => {
    assertOpen()
    if (state.pinEnabled) throw new JournalError('PIN уже включен')
    const salt = randomBytes(16)
    const length = asPinLength(pin)
    const key = await deriveKey(pin, salt, KDF_ITERATIONS)
    sessionKey = key
    state.pinEnabled = true
    state.pinLength = length
    state.locked = false
    await db.settings.put({
      id: SETTINGS_ID,
      theme: state.theme,
      pinEnabled: true,
      pinLength: length,
      salt: bytesToBase64(salt),
      iterations: KDF_ITERATIONS,
    })
    await writeVault(snapshot(), key)
  })
}

export function disablePin(pin: string) {
  return enqueue(async () => {
    const key = await settingsKey(pin)
    const vault = await db.vault.get(VAULT_ID)
    if (!vault) throw new JournalError('Зашифрованный журнал не найден')
    try {
      parseJournalPayload(decryptJson(vault.iv, vault.ciphertext, key))
    } catch {
      throw new JournalError('Неверный PIN-код')
    }
    sessionKey = null
    state.pinEnabled = false
    state.pinLength = null
    state.locked = false
    await db.settings.put({
      id: SETTINGS_ID,
      theme: state.theme,
      pinEnabled: false,
      pinLength: null,
      salt: null,
      iterations: null,
    })
    await writePlain(snapshot())
  })
}

export function changePin(currentPin: string, nextPin: string) {
  return enqueue(async () => {
    const key = await settingsKey(currentPin)
    const vault = await db.vault.get(VAULT_ID)
    if (!vault) throw new JournalError('Зашифрованный журнал не найден')
    let payload: JournalPayload
    try {
      payload = parseJournalPayload(decryptJson(vault.iv, vault.ciphertext, key))
    } catch {
      throw new JournalError('Неверный PIN-код')
    }
    const salt = randomBytes(16)
    const length = asPinLength(nextPin)
    const nextKey = await deriveKey(nextPin, salt, KDF_ITERATIONS)
    sessionKey = nextKey
    applyPayload(payload)
    state.pinLength = length
    state.locked = false
    await db.settings.put({
      id: SETTINGS_ID,
      theme: state.theme,
      pinEnabled: true,
      pinLength: length,
      salt: bytesToBase64(salt),
      iterations: KDF_ITERATIONS,
    })
    await writeVault(payload, nextKey)
  })
}

export function setTheme(theme: ThemeName) {
  state.theme = theme
  applyTheme(theme)
  return db.settings.update(SETTINGS_ID, { theme })
}

export interface EntryInput {
  id?: string
  serviceTypeId: string
  patientLastName: string
  quantity: number
  performedAt: string
}

export function saveEntry(input: EntryInput) {
  return enqueue(async () => {
    assertOpen()
    const type = state.serviceTypes.find(item => item.id === input.serviceTypeId)
    if (!type) throw new JournalError('Услуга не найдена')
    const quantity = type.quantityMode === 'counter'
      ? input.quantity
      : 1
    if (!Number.isInteger(quantity) || quantity < 1) throw new JournalError('Количество осмотров не меньше 1')
    const now = new Date().toISOString()
    if (input.id) {
      const current = state.entries.find(item => item.id === input.id)
      if (!current) throw new JournalError('Запись не найдена')
      current.serviceTypeId = input.serviceTypeId
      current.patientLastName = input.patientLastName
      current.quantity = quantity
      current.performedAt = input.performedAt
      current.updatedAt = now
    } else {
      state.entries.unshift({
        id: createId(),
        serviceTypeId: input.serviceTypeId,
        patientLastName: input.patientLastName,
        quantity,
        performedAt: input.performedAt,
        createdAt: now,
        updatedAt: now,
      })
    }
    await persist()
  })
}

export function deleteEntry(id: string) {
  return enqueue(async () => {
    assertOpen()
    state.entries = state.entries.filter(item => item.id !== id)
    await persist()
  })
}

function shiftsInScope(current: Shift, scope: SeriesScope) {
  if (!current.seriesId || scope === 'one') return [current]
  const series = state.shifts.filter(item => item.seriesId === current.seriesId)
  if (scope === 'following') return series.filter(item => (item.seriesIndex ?? 0) >= (current.seriesIndex ?? 0))
  return series
}

export function saveShift(draft: ShiftDraft, editingId: string | null, scope: SeriesScope) {
  return enqueue(async () => {
    assertOpen()
    assertShiftDuration(draft.startAt, draft.endAt)
    if (!draft.title.trim()) throw new JournalError('Введите название смены')

    if (!editingId) {
      const created = expandWeekly(draft)
      assertNoOverlap(state.shifts, created, new Set())
      state.shifts.push(...created)
      await persist()
      return
    }

    const current = state.shifts.find(item => item.id === editingId)
    if (!current) throw new JournalError('Смена не найдена')
    const targets = shiftsInScope(current, scope)
    const ignore = new Set(targets.map(item => item.id))
    const updated = targets.map(item => retimeShift(item, draft))
    assertNoOverlap(state.shifts, updated, ignore)
    const byId = new Map(updated.map(item => [item.id, item]))
    state.shifts = state.shifts.map(item => byId.get(item.id) ?? item)
    await persist()
  })
}

export function deleteShift(id: string, scope: SeriesScope) {
  return enqueue(async () => {
    assertOpen()
    const current = state.shifts.find(item => item.id === id)
    if (!current) return
    const targets = shiftsInScope(current, scope)
    const ids = new Set(targets.map(item => item.id))
    state.shifts = state.shifts.filter(item => !ids.has(item.id))
    await persist()
  })
}

export interface EventInput {
  id?: string
  title: string
  startAt: string
  endAt: string | null
  allDay: boolean
  description: string
  color: string
}

export function saveEvent(input: EventInput) {
  return enqueue(async () => {
    assertOpen()
    if (!input.title.trim()) throw new JournalError('Введите название события')
    if (input.id) {
      const current = state.events.find(item => item.id === input.id)
      if (!current) throw new JournalError('Событие не найдено')
      Object.assign(current, {
        title: input.title.trim(),
        startAt: input.startAt,
        endAt: input.endAt,
        allDay: input.allDay,
        description: input.description.trim(),
        color: input.color,
      })
    } else {
      state.events.push({
        id: createId(),
        title: input.title.trim(),
        startAt: input.startAt,
        endAt: input.endAt,
        allDay: input.allDay,
        description: input.description.trim(),
        color: input.color,
      })
    }
    await persist()
  })
}

export function deleteEvent(id: string) {
  return enqueue(async () => {
    assertOpen()
    state.events = state.events.filter(item => item.id !== id)
    await persist()
  })
}

export function saveServiceType(input: { id?: string, name: string, quantityMode: QuantityMode, color: string }) {
  return enqueue(async () => {
    assertOpen()
    const name = input.name.trim()
    if (!name) throw new JournalError('Введите название услуги')
    const duplicate = state.serviceTypes.find(item => !item.archived && item.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU') && item.id !== input.id)
    if (duplicate) throw new JournalError('Такая услуга уже есть')
    if (input.id) {
      const current = state.serviceTypes.find(item => item.id === input.id)
      if (!current) throw new JournalError('Услуга не найдена')
      current.name = name
      current.color = input.color
      if (current.quantityMode !== input.quantityMode) {
        if (state.entries.some(entry => entry.serviceTypeId === current.id)) throw new JournalError('Режим количества нельзя сменить: уже есть записи')
        current.quantityMode = input.quantityMode
      }
    } else {
      const sortOrder = state.serviceTypes.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1
      state.serviceTypes.push({
        id: createId(),
        name,
        quantityMode: input.quantityMode,
        sortOrder,
        color: input.color,
        archived: false,
      })
    }
    await persist()
  })
}

export function archiveServiceType(id: string, archived: boolean) {
  return enqueue(async () => {
    assertOpen()
    const current = state.serviceTypes.find(item => item.id === id)
    if (!current) return
    current.archived = archived
    await persist()
  })
}

export function deleteServiceType(id: string) {
  return enqueue(async () => {
    assertOpen()
    if (state.entries.some(entry => entry.serviceTypeId === id)) throw new JournalError('Есть записи с этой услугой. Ее можно архивировать.')
    state.serviceTypes = state.serviceTypes.filter(item => item.id !== id)
    await persist()
  })
}

export function saveShiftType(input: { id?: string, name: string, color: string, defaultDurationMinutes: number }) {
  return enqueue(async () => {
    assertOpen()
    const name = input.name.trim()
    if (!name) throw new JournalError('Введите название смены')
    if (input.defaultDurationMinutes < 1 || input.defaultDurationMinutes > 48 * 60) throw new JournalError('Длительность типа смены — от 1 минуты до 48 часов')
    if (input.id) {
      const current = state.shiftTypes.find(item => item.id === input.id)
      if (!current) throw new JournalError('Тип смены не найден')
      current.name = name
      current.color = input.color
      current.defaultDurationMinutes = input.defaultDurationMinutes
    } else {
      state.shiftTypes.push({
        id: createId(),
        name,
        color: input.color,
        defaultDurationMinutes: input.defaultDurationMinutes,
      })
    }
    await persist()
  })
}

export function deleteShiftType(id: string) {
  return enqueue(async () => {
    assertOpen()
    if (state.shifts.some(shift => shift.shiftTypeId === id)) throw new JournalError('Этот тип уже используется в календаре')
    state.shiftTypes = state.shiftTypes.filter(item => item.id !== id)
    await persist()
  })
}

export interface ImportedJournal {
  payload: JournalPayload
  theme: ThemeName
  encrypted: boolean
  salt?: string
  iterations?: number
  pinLength?: PinLength
  key?: Uint8Array
}

export function replaceJournal(imported: ImportedJournal) {
  return enqueue(async () => {
    applyPayload(imported.payload)
    state.theme = imported.theme
    applyTheme(imported.theme)
    if (imported.encrypted && imported.key && imported.salt && imported.iterations) {
      sessionKey = imported.key
      state.pinEnabled = true
      state.pinLength = imported.pinLength ?? 4
      state.locked = false
      await db.settings.put({
        id: SETTINGS_ID,
        theme: imported.theme,
        pinEnabled: true,
        pinLength: imported.pinLength ?? 4,
        salt: imported.salt,
        iterations: imported.iterations,
      })
      await writeVault(imported.payload, imported.key)
      return
    }
    sessionKey = null
    state.pinEnabled = false
    state.pinLength = null
    state.locked = false
    await db.settings.put({
      id: SETTINGS_ID,
      theme: imported.theme,
      pinEnabled: false,
      pinLength: null,
      salt: null,
      iterations: null,
    })
    await writePlain(imported.payload)
  })
}

export async function currentBackup() {
  const exportedAt = new Date().toISOString()
  if (state.pinEnabled) {
    assertOpen()
    const settings = await db.settings.get(SETTINGS_ID)
    if (!sessionKey || !settings?.salt || !settings.iterations) throw new JournalError('Сначала откройте журнал')
    return {
      version: 1 as const,
      exportedAt,
      encrypted: true as const,
      theme: state.theme,
      pinLength: state.pinLength ?? 4,
      salt: settings.salt,
      iterations: settings.iterations,
      ...encryptJson(snapshot(), sessionKey),
    }
  }
  const payload = snapshot()
  return {
    version: 1 as const,
    exportedAt,
    encrypted: false as const,
    theme: state.theme,
    serviceTypes: payload.serviceTypes,
    entries: payload.entries,
    shiftTypes: payload.shiftTypes,
    shifts: payload.shifts,
    events: payload.events,
  }
}

export async function readEncryptedBackup(pin: string, file: { iv: string, ciphertext: string, salt: string, iterations: number }): Promise<{ payload: JournalPayload, key: Uint8Array }> {
  try {
    const key = await deriveKey(pin, base64ToBytes(file.salt), file.iterations)
    return {
      key,
      payload: parseJournalPayload(decryptJson(file.iv, file.ciphertext, key)),
    }
  } catch {
    throw new JournalError('Неверный PIN-код для этой копии')
  }
}

import { reactive } from 'vue'

import { db } from '@/shared/db/db'
import { JournalError } from '@/shared/domain/error'
import { SETTINGS_ID, VAULT_ID } from '@/shared/db/types'
import { encryptJson } from '@/shared/crypto/journal-crypto'
import { defaultServiceTypes, defaultShiftTypes } from '@/shared/db/defaults'
import type {
  CalendarEvent,
  JournalPayload,
  PinLength,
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

export const journalState = reactive({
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

export function readSessionKey() {
  return sessionKey
}

export function setSessionKey(key: Uint8Array | null) {
  sessionKey = key
}

export function snapshot(): JournalPayload {
  return {
    version: 1,
    serviceTypes: journalState.serviceTypes.map(item => ({ ...item })),
    entries: journalState.entries.map(item => ({ ...item })),
    shiftTypes: journalState.shiftTypes.map(item => ({ ...item })),
    shifts: journalState.shifts.map(item => ({ ...item })),
    events: journalState.events.map(item => ({ ...item })),
  }
}

export function commit(next: JournalPayload) {
  journalState.serviceTypes = next.serviceTypes
  journalState.entries = next.entries
  journalState.shiftTypes = next.shiftTypes
  journalState.shifts = next.shifts
  journalState.events = next.events
}

export function applyPayload(payload: JournalPayload) {
  journalState.serviceTypes = payload.serviceTypes.slice().sort((a, b) => a.sortOrder - b.sortOrder)
  journalState.entries = payload.entries.slice()
  journalState.shiftTypes = payload.shiftTypes.slice().sort((a, b) => a.defaultDurationMinutes - b.defaultDurationMinutes || a.name.localeCompare(b.name, 'ru'))
  journalState.shifts = payload.shifts.slice()
  journalState.events = payload.events.slice()
}

export function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task)
  queue = run.then(() => {}, () => {})
  return run
}

export function assertOpen() {
  if (journalState.locked || (journalState.pinEnabled && !sessionKey)) throw new JournalError('Журнал заблокирован')
}

export async function loadSnapshot(): Promise<Snapshot> {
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

export function writeSettings(record: Omit<SettingsRecord, 'id'>) {
  return db.settings.put({
    id: SETTINGS_ID,
    ...record,
  })
}

export async function writePlain(payload: JournalPayload) {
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

export async function writeVault(payload: JournalPayload, key: Uint8Array) {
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

export async function persist() {
  const payload = snapshot()
  if (journalState.pinEnabled) {
    if (!sessionKey) throw new JournalError('Журнал заблокирован')
    await writeVault(payload, sessionKey)
    return
  }
  await writePlain(payload)
}

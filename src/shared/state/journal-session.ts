import { liveQuery } from 'dexie'

import { db } from '@/shared/db/db'
import { applyTheme } from '@/shared/state/theme'
import { JournalError } from '@/shared/domain/error'
import { decryptJson, deriveKey } from '@/shared/crypto/journal-crypto'
import { KDF_ITERATIONS, SETTINGS_ID, VAULT_ID } from '@/shared/db/types'
import { parseJournalPayload, PIN_LENGTHS } from '@/shared/domain/schemas'
import { base64ToBytes, bytesToBase64, randomBytes } from '@/shared/crypto/bytes'
import {
  applyPayload,
  assertOpen,
  enqueue,
  journalState,
  loadSnapshot,
  setSessionKey,
  snapshot,
  writePlain,
  writeSettings,
  writeVault,
} from '@/shared/state/journal-runtime'
import type { JournalPayload, PinLength, ThemeName } from '@/shared/db/types'

export function useJournal() {
  return journalState
}

let started = false

export function initJournal() {
  if (started) return
  started = true
  let hydrated = false
  liveQuery(loadSnapshot).subscribe({
    next(snapshotValue) {
      if (hydrated) return
      hydrated = true
      journalState.theme = snapshotValue.settings.theme
      journalState.pinEnabled = snapshotValue.settings.pinEnabled
      journalState.pinLength = snapshotValue.settings.pinLength ?? (snapshotValue.settings.pinEnabled ? 4 : null)
      applyTheme(snapshotValue.settings.theme)
      if (!snapshotValue.settings.pinEnabled) {
        applyPayload(snapshotValue.plain)
        journalState.locked = false
      } else {
        journalState.locked = true
      }
      journalState.ready = true
    },
    error() {
      journalState.error = 'Не удалось открыть локальную базу'
      journalState.ready = true
    },
  })
}

function asPinLength(pin: string): PinLength {
  const length = PIN_LENGTHS.find(item => item === pin.length)
  if (!length) throw new JournalError('PIN — 4 или 6 цифр')
  return length
}

async function settingsKey(pin: string): Promise<Uint8Array> {
  const settings = await db.settings.get(SETTINGS_ID)
  if (!settings?.pinEnabled || !settings.salt || !settings.iterations) throw new JournalError('Настройка PIN-кода не настроена')
  return deriveKey(pin, base64ToBytes(settings.salt), settings.iterations)
}

export function unlock(pin: string) {
  return enqueue(async () => {
    const settings = await db.settings.get(SETTINGS_ID)
    const vault = await db.vault.get(VAULT_ID)
    if (!settings?.pinEnabled || !settings.salt || !settings.iterations || !vault) throw new JournalError('Настройка PIN-кода не настроена')
    try {
      const key = await deriveKey(pin, base64ToBytes(settings.salt), settings.iterations)
      const payload = parseJournalPayload(decryptJson(vault.iv, vault.ciphertext, key))
      setSessionKey(key)
      applyPayload(payload)
      journalState.locked = false
      journalState.pinEnabled = true
    } catch (error) {
      if (error instanceof JournalError) throw error
      throw new JournalError('Неверный PIN-код')
    }
  })
}

export function lock() {
  if (!journalState.pinEnabled || journalState.locked) return Promise.resolve()
  return enqueue(async () => {
    if (!journalState.pinEnabled || journalState.locked) return
    setSessionKey(null)
    journalState.serviceTypes = []
    journalState.entries = []
    journalState.shiftTypes = []
    journalState.shifts = []
    journalState.events = []
    journalState.locked = true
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
    if (journalState.pinEnabled) throw new JournalError('PIN уже включен')
    const salt = randomBytes(16)
    const length = asPinLength(pin)
    const key = await deriveKey(pin, salt, KDF_ITERATIONS)
    setSessionKey(key)
    journalState.pinEnabled = true
    journalState.pinLength = length
    journalState.locked = false
    await writeSettings({
      theme: journalState.theme,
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
    setSessionKey(null)
    journalState.pinEnabled = false
    journalState.pinLength = null
    journalState.locked = false
    await writeSettings({
      theme: journalState.theme,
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
    setSessionKey(nextKey)
    applyPayload(payload)
    journalState.pinLength = length
    journalState.locked = false
    await writeSettings({
      theme: journalState.theme,
      pinEnabled: true,
      pinLength: length,
      salt: bytesToBase64(salt),
      iterations: KDF_ITERATIONS,
    })
    await writeVault(payload, nextKey)
  })
}

export function setTheme(theme: ThemeName) {
  journalState.theme = theme
  applyTheme(theme)
  return db.settings.update(SETTINGS_ID, { theme })
}

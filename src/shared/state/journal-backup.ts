import { db } from '@/shared/db/db'
import { SETTINGS_ID } from '@/shared/db/types'
import { applyTheme } from '@/shared/state/theme'
import { JournalError } from '@/shared/domain/error'
import { base64ToBytes } from '@/shared/crypto/bytes'
import { parseJournalPayload } from '@/shared/domain/schemas'
import { decryptJson, deriveKey, encryptJson } from '@/shared/crypto/journal-crypto'
import {
  applyPayload,
  assertOpen,
  enqueue,
  journalState,
  readSessionKey,
  setSessionKey,
  snapshot,
  writePlain,
  writeSettings,
  writeVault,
} from '@/shared/state/journal-runtime'
import type { JournalPayload, PinLength, ThemeName } from '@/shared/db/types'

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
    journalState.theme = imported.theme
    applyTheme(imported.theme)
    if (imported.encrypted && imported.key && imported.salt && imported.iterations) {
      setSessionKey(imported.key)
      journalState.pinEnabled = true
      journalState.pinLength = imported.pinLength ?? 4
      journalState.locked = false
      await writeSettings({
        theme: imported.theme,
        pinEnabled: true,
        pinLength: imported.pinLength ?? 4,
        salt: imported.salt,
        iterations: imported.iterations,
      })
      await writeVault(imported.payload, imported.key)
      return
    }
    setSessionKey(null)
    journalState.pinEnabled = false
    journalState.pinLength = null
    journalState.locked = false
    await writeSettings({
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
  if (journalState.pinEnabled) {
    assertOpen()
    const settings = await db.settings.get(SETTINGS_ID)
    const key = readSessionKey()
    if (!key || !settings?.salt || !settings.iterations) throw new JournalError('Сначала откройте журнал')
    return {
      version: 1 as const,
      exportedAt,
      encrypted: true as const,
      theme: journalState.theme,
      pinLength: journalState.pinLength ?? 4,
      salt: settings.salt,
      iterations: settings.iterations,
      ...encryptJson(snapshot(), key),
    }
  }
  const payload = snapshot()
  return {
    version: 1 as const,
    exportedAt,
    encrypted: false as const,
    theme: journalState.theme,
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

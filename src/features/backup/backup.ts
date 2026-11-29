import { JournalError } from '@/shared/domain/error'
import { downloadBlob } from '@/shared/lib/download'
import { BackupSchema } from '@/shared/domain/schemas'
import { currentBackup, readEncryptedBackup, replaceJournal } from '@/shared/state/journal'
import type { JournalPayload } from '@/shared/db/types'
import type { BackupFile } from '@/shared/domain/schemas'

import * as v from 'valibot'

export async function downloadBackup() {
  const file = await currentBackup()
  const day = file.exportedAt.slice(0, 10)
  downloadBlob(`zhurnal-${day}.json`, new Blob([
    JSON.stringify(file),
  ], { type: 'application/json' }))
}

export function parseBackup(raw: unknown): BackupFile {
  const parsed = v.safeParse(BackupSchema, raw)
  if (!parsed.success) throw new JournalError('Файл копии не подходит')
  return parsed.output
}

export function payloadFromPlain(file: Extract<BackupFile, { encrypted: false }>): JournalPayload {
  return {
    version: 1,
    serviceTypes: file.serviceTypes,
    entries: file.entries,
    shiftTypes: file.shiftTypes,
    shifts: file.shifts,
    events: file.events,
  }
}

export async function restorePlain(file: Extract<BackupFile, { encrypted: false }>) {
  await replaceJournal({
    payload: payloadFromPlain(file),
    theme: file.theme,
    encrypted: false,
  })
}

export async function restoreEncrypted(file: Extract<BackupFile, { encrypted: true }>, pin: string) {
  const opened = await readEncryptedBackup(pin, file)
  await replaceJournal({
    payload: opened.payload,
    theme: file.theme,
    encrypted: true,
    salt: file.salt,
    iterations: file.iterations,
    pinLength: file.pinLength,
    key: opened.key,
  })
}

import type { PinLength, ThemeName } from '@/shared/domain/schemas'

export type {
  CalendarEvent,
  JournalPayload,
  PinLength,
  QuantityMode,
  ServiceEntry,
  ServiceType,
  Shift,
  ShiftType,
  ThemeName,
} from '@/shared/domain/schemas'

export type SeriesScope = 'one' | 'following' | 'all'

export interface SettingsRecord {
  id: 'app'
  theme: ThemeName
  pinEnabled: boolean
  pinLength: PinLength | null
  salt: string | null
  iterations: number | null
}

export interface VaultRecord {
  id: 'journal'
  iv: string
  ciphertext: string
}

export const SETTINGS_ID = 'app' as const
export const VAULT_ID = 'journal' as const
export const KDF_ITERATIONS = 120_000

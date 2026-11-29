export type QuantityMode = 'single' | 'counter'
export type ThemeName = 'dark' | 'light'
export type SeriesScope = 'one' | 'following' | 'all'
export type PinLength = 4 | 6

export interface ServiceType {
  id: string
  name: string
  quantityMode: QuantityMode
  sortOrder: number
  color: string
  archived: boolean
}

export interface ServiceEntry {
  id: string
  serviceTypeId: string
  patientLastName: string
  quantity: number
  performedAt: string
  createdAt: string
  updatedAt: string
}

export interface ShiftType {
  id: string
  name: string
  color: string
  defaultDurationMinutes: number
}

export interface Shift {
  id: string
  shiftTypeId: string
  title: string
  color: string
  startAt: string
  endAt: string
  seriesId: string | null
  seriesIndex: number | null
}

export interface CalendarEvent {
  id: string
  title: string
  startAt: string
  endAt: string | null
  allDay: boolean
  description: string
  color: string
}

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

export interface JournalPayload {
  version: 1
  serviceTypes: ServiceType[]
  entries: ServiceEntry[]
  shiftTypes: ShiftType[]
  shifts: Shift[]
  events: CalendarEvent[]
}

export const SETTINGS_ID = 'app' as const
export const VAULT_ID = 'journal' as const
export const KDF_ITERATIONS = 120_000

export class JournalError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'JournalError'
  }
}

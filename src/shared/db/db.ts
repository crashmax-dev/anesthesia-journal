import Dexie from 'dexie'
import type { EntityTable } from 'dexie'

import { defaultServiceTypes, defaultShiftTypes } from '@/shared/db/defaults'
import type {
  CalendarEvent,
  ServiceEntry,
  ServiceType,
  SettingsRecord,
  Shift,
  ShiftType,
  VaultRecord,
} from '@/shared/db/types'

export class JournalDatabase extends Dexie {
  settings!: EntityTable<SettingsRecord, 'id'>
  serviceTypes!: EntityTable<ServiceType, 'id'>
  entries!: EntityTable<ServiceEntry, 'id'>
  shiftTypes!: EntityTable<ShiftType, 'id'>
  shifts!: EntityTable<Shift, 'id'>
  events!: EntityTable<CalendarEvent, 'id'>
  vault!: EntityTable<VaultRecord, 'id'>

  constructor() {
    super('anesthesia-journal')
    this.version(1).stores({
      settings: 'id',
      serviceTypes: 'id, sortOrder, archived',
      entries: 'id, serviceTypeId, performedAt',
      shiftTypes: 'id',
      shifts: 'id, seriesId, startAt, endAt',
      events: 'id, startAt',
      vault: 'id',
    })
  }
}

export const db = new JournalDatabase()

db.on('populate', () => {
  db.settings.add({
    id: 'app',
    theme: 'dark',
    pinEnabled: false,
    pinLength: null,
    salt: null,
    iterations: null,
  })
  db.serviceTypes.bulkAdd(defaultServiceTypes())
  db.shiftTypes.bulkAdd(defaultShiftTypes())
})

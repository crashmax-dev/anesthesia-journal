import { createId } from '@/shared/id'
import { applyEvent, removeEvent } from '@/shared/domain/events'
import { applyShift, removeShift } from '@/shared/domain/shifts'
import { applyEntry, removeEntry } from '@/shared/domain/entries'
import { applyShiftType, removeShiftType } from '@/shared/domain/shift-types'
import { assertOpen, commit, enqueue, persist, snapshot } from '@/shared/state/journal-runtime'
import { applyServiceType, removeServiceType, setServiceArchived } from '@/shared/domain/services'
import type { EventInput } from '@/shared/domain/events'
import type { ShiftDraft } from '@/shared/domain/shifts'
import type { EntryInput } from '@/shared/domain/entries'
import type { ServiceTypeInput } from '@/shared/domain/services'
import type { ShiftTypeInput } from '@/shared/domain/shift-types'
import type { JournalPayload, SeriesScope } from '@/shared/db/types'

function edit(change: (payload: JournalPayload) => JournalPayload) {
  return enqueue(async () => {
    assertOpen()
    const current = snapshot()
    const next = change(current)
    if (next === current) return
    commit(next)
    await persist()
  })
}

export function saveEntry(input: EntryInput) {
  return edit(payload => applyEntry(payload, input, {
    now: new Date().toISOString(),
    nextId: createId(),
  }))
}

export function deleteEntry(id: string) {
  return edit(payload => removeEntry(payload, id))
}

export function saveShift(draft: ShiftDraft, editingId: string | null, scope: SeriesScope) {
  return edit(payload => applyShift(payload, { draft, editingId, scope }))
}

export function deleteShift(id: string, scope: SeriesScope) {
  return edit(payload => removeShift(payload, id, scope))
}

export function saveEvent(input: EventInput) {
  return edit(payload => applyEvent(payload, input, createId()))
}

export function deleteEvent(id: string) {
  return edit(payload => removeEvent(payload, id))
}

export function saveServiceType(input: ServiceTypeInput) {
  return edit(payload => applyServiceType(payload, input, createId()))
}

export function archiveServiceType(id: string, archived: boolean) {
  return edit(payload => setServiceArchived(payload, id, archived))
}

export function deleteServiceType(id: string) {
  return edit(payload => removeServiceType(payload, id))
}

export function saveShiftType(input: ShiftTypeInput) {
  return edit(payload => applyShiftType(payload, input, createId()))
}

export function deleteShiftType(id: string) {
  return edit(payload => removeShiftType(payload, id))
}

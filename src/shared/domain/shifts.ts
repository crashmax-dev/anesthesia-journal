import { parseDate, toCalendarDate } from '@internationalized/date'

import { createId } from '@/shared/id'
import { readName } from '@/shared/domain/text'
import { JournalError } from '@/shared/domain/error'
import { MAX_SHIFT_MINUTES } from '@/shared/domain/schemas'
import { dayBounds, formatShortDay, formatTime, fromIso, isoMs, toIso } from '@/shared/domain/dates'
import type { DayParts, Period } from '@/shared/domain/dates'
import type { CalendarEvent, JournalPayload, SeriesScope, Shift } from '@/shared/db/types'

export interface ShiftDraft {
  shiftTypeId: string
  title: string
  color: string
  startAt: string
  endAt: string
  repeatUntil: string | null
}

export function durationMinutes(startAt: string, endAt: string): number {
  return (isoMs(endAt) - isoMs(startAt)) / 60000
}

export function overlaps(left: { startAt: string, endAt: string }, right: { startAt: string, endAt: string }): boolean {
  return isoMs(left.startAt) < isoMs(right.endAt) && isoMs(right.startAt) < isoMs(left.endAt)
}

export function overlapsDay(startAt: string, endAt: string | null, date: DayParts): boolean {
  const bounds = dayBounds(date)
  const start = isoMs(startAt)
  const end = endAt
    ? isoMs(endAt)
    : start + 1
  return start < bounds.endMs && end > bounds.startMs
}

export function eventOnDay(event: CalendarEvent, date: DayParts): boolean {
  return overlapsDay(event.startAt, event.endAt, date)
}

export function overlapMinutes(startAt: string, endAt: string, period: Period): number {
  const start = Math.max(isoMs(startAt), period.startMs)
  const end = Math.min(isoMs(endAt), period.endMs)
  return Math.max(0, (end - start) / 60000)
}

export function expandWeekly(draft: ShiftDraft): Shift[] {
  const start = fromIso(draft.startAt)
  const minutes = durationMinutes(draft.startAt, draft.endAt)
  if (!draft.repeatUntil) {
    return [
      {
        id: createId(),
        shiftTypeId: draft.shiftTypeId,
        title: draft.title,
        color: draft.color,
        startAt: draft.startAt,
        endAt: draft.endAt,
        seriesId: null,
        seriesIndex: null,
      },
    ]
  }

  const until = parseDate(draft.repeatUntil)
  const seriesId = createId()
  const shifts: Shift[] = []
  let cursor = start
  let index = 0
  while (toCalendarDate(cursor).compare(until) <= 0 && index < 53) {
    const startAt = toIso(cursor)
    const endAt = toIso(fromIso(new Date(cursor.toDate().getTime() + minutes * 60000).toISOString()))
    shifts.push({
      id: createId(),
      shiftTypeId: draft.shiftTypeId,
      title: draft.title,
      color: draft.color,
      startAt,
      endAt,
      seriesId,
      seriesIndex: index,
    })
    cursor = cursor.add({ weeks: 1 })
    index += 1
  }
  if (shifts.length === 0) throw new JournalError('Дата повтора раньше начала смены')
  return shifts
}

export function retimeShift(shift: Shift, draft: ShiftDraft): Shift {
  const original = fromIso(shift.startAt)
  const clock = fromIso(draft.startAt)
  const minutes = durationMinutes(draft.startAt, draft.endAt)
  const start = original.set({
    hour: clock.hour,
    minute: clock.minute,
    second: 0,
    millisecond: 0,
  })
  const end = fromIso(new Date(start.toDate().getTime() + minutes * 60000).toISOString())
  return {
    ...shift,
    shiftTypeId: draft.shiftTypeId,
    title: draft.title,
    color: draft.color,
    startAt: toIso(start),
    endAt: toIso(end),
  }
}

export function assertShiftDuration(startAt: string, endAt: string) {
  const minutes = durationMinutes(startAt, endAt)
  if (minutes <= 0) throw new JournalError('Окончание должно быть позже начала')
  if (minutes > MAX_SHIFT_MINUTES) throw new JournalError('Длительность смены должна быть от 1 минуты до 48 часов')
}

function shiftsInScope(shifts: Shift[], current: Shift, scope: SeriesScope) {
  if (!current.seriesId || scope === 'one') return [current]
  const series = shifts.filter(item => item.seriesId === current.seriesId)
  if (scope === 'following') return series.filter(item => (item.seriesIndex ?? 0) >= (current.seriesIndex ?? 0))
  return series
}

export function applyShift(payload: JournalPayload, input: { draft: ShiftDraft, editingId: string | null, scope: SeriesScope }): JournalPayload {
  const draft = {
    ...input.draft,
    title: readName(input.draft.title),
  }
  assertShiftDuration(draft.startAt, draft.endAt)
  if (!input.editingId) {
    const created = expandWeekly(draft)
    assertNoOverlap(payload.shifts, created, new Set())
    return {
      ...payload,
      shifts: [
        ...payload.shifts,
        ...created,
      ],
    }
  }
  const current = payload.shifts.find(item => item.id === input.editingId)
  if (!current) throw new JournalError('Смена не найдена')
  const targets = shiftsInScope(payload.shifts, current, input.scope)
  const ignore = new Set(targets.map(item => item.id))
  const updated = targets.map(item => retimeShift(item, draft))
  assertNoOverlap(payload.shifts, updated, ignore)
  const byId = new Map(updated.map(item => [item.id, item]))
  return {
    ...payload,
    shifts: payload.shifts.map(item => byId.get(item.id) ?? item),
  }
}

export function removeShift(payload: JournalPayload, id: string, scope: SeriesScope): JournalPayload {
  const current = payload.shifts.find(item => item.id === id)
  if (!current) return payload
  const ids = new Set(shiftsInScope(payload.shifts, current, scope).map(item => item.id))
  return {
    ...payload,
    shifts: payload.shifts.filter(item => !ids.has(item.id)),
  }
}

export function assertNoOverlap(existing: Shift[], candidates: Shift[], ignoreIds: Set<string>): void {
  const pool = existing.filter(shift => !ignoreIds.has(shift.id))
  for (const candidate of candidates) {
    const hit = pool.find(shift => overlaps(candidate, shift))
      ?? candidates.find(shift => shift.id !== candidate.id && overlaps(candidate, shift))
    if (hit) {
      throw new JournalError(`Смена пересекается с «${hit.title}» ${formatShortDay(hit.startAt)} ${formatTime(hit.startAt)}`)
    }
  }
}

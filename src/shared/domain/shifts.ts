import { parseDate, toCalendarDate } from '@internationalized/date'

import { createId } from '@/shared/id'
import { JournalError } from '@/shared/db/types'
import { dayBounds, formatShortDay, formatTime, fromIso, isoMs, toIso } from '@/shared/domain/dates'
import type { DayParts, Period } from '@/shared/domain/dates'
import type { CalendarEvent, Shift } from '@/shared/db/types'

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

import { describe, expect, it } from 'vitest'

import { JournalError } from '@/shared/domain/error'
import { dayBounds, formatShortDay, formatTime, toIso, zonedFromParts } from '@/shared/domain/dates'
import {
  assertNoOverlap,
  durationMinutes,
  expandWeekly,
  overlapMinutes,
  overlaps,
  overlapsDay,
  retimeShift,
} from '@/shared/domain/shifts'
import type { Shift } from '@/shared/db/types'

function at(day: number, hour: number, minute = 0) {
  return toIso(zonedFromParts({ year: 2026, month: 11, day }, hour, minute))
}

function shift(partial: Partial<Shift> & Pick<Shift, 'id' | 'startAt' | 'endAt'>): Shift {
  return {
    shiftTypeId: 'day',
    title: 'День',
    color: '#5b8cff',
    seriesId: null,
    seriesIndex: null,
    ...partial,
  }
}

describe('shifts', () => {
  it('считает длительность и пересечение полуинтервалов', () => {
    expect(durationMinutes(at(2, 8), at(2, 16))).toBe(480)
    expect(overlaps(
      {
        startAt: at(2, 8),
        endAt: at(2, 12),
      },
      {
        startAt: at(2, 11),
        endAt: at(2, 13),
      },
    )).toBe(true)
    expect(overlaps(
      {
        startAt: at(2, 8),
        endAt: at(2, 12),
      },
      {
        startAt: at(2, 12),
        endAt: at(2, 14),
      },
    )).toBe(false)
  })

  it('относит смену к суткам и к периоду по пересечению', () => {
    expect(overlapsDay(at(1, 22), at(2, 6), { year: 2026, month: 11, day: 1 })).toBe(true)
    expect(overlapsDay(at(1, 22), at(2, 6), { year: 2026, month: 11, day: 2 })).toBe(true)
    expect(overlapsDay(at(1, 22), at(2, 6), { year: 2026, month: 11, day: 3 })).toBe(false)
    expect(overlapMinutes(at(1, 22), at(2, 6), dayBounds({ year: 2026, month: 11, day: 1 }))).toBe(2 * 60)
    expect(overlapMinutes(at(1, 22), at(2, 6), dayBounds({ year: 2026, month: 11, day: 2 }))).toBe(6 * 60)
  })

  it('разворачивает разовую смену и еженедельную серию', () => {
    const once = expandWeekly({
      shiftTypeId: 'day',
      title: 'День',
      color: '#5b8cff',
      startAt: at(2, 8),
      endAt: at(2, 16),
      repeatUntil: null,
    })
    expect(once).toHaveLength(1)
    expect(once[0]).toMatchObject({
      seriesId: null,
      seriesIndex: null,
      startAt: at(2, 8),
      endAt: at(2, 16),
    })

    const series = expandWeekly({
      shiftTypeId: 'day',
      title: 'День',
      color: '#5b8cff',
      startAt: at(2, 8),
      endAt: at(2, 16),
      repeatUntil: '2026-11-16',
    })
    expect(series).toHaveLength(3)
    expect(new Set(series.map(item => item.seriesId)).size).toBe(1)
    expect(series.map(item => item.seriesIndex)).toEqual([0, 1, 2])
    expect(series[1]?.startAt).toBe(at(9, 8))
    expect(series[2]?.endAt).toBe(at(16, 16))
  })

  it('останавливает серию на 53 сменах и отвергает повтор раньше начала', () => {
    const capped = expandWeekly({
      shiftTypeId: 'day',
      title: 'День',
      color: '#5b8cff',
      startAt: at(2, 8),
      endAt: at(2, 16),
      repeatUntil: '2028-11-02',
    })
    expect(capped).toHaveLength(53)

    expect(() => expandWeekly({
      shiftTypeId: 'day',
      title: 'День',
      color: '#5b8cff',
      startAt: at(2, 8),
      endAt: at(2, 16),
      repeatUntil: '2026-11-01',
    })).toThrow(new JournalError('Дата повтора раньше начала смены'))
  })

  it('переносит часы черновика на день исходной смены', () => {
    const updated = retimeShift(shift({
      id: 'keep',
      startAt: at(2, 8),
      endAt: at(2, 16),
      seriesId: 'series',
      seriesIndex: 1,
    }), {
      shiftTypeId: 'night',
      title: 'Ночь',
      color: '#e0a15a',
      startAt: at(10, 22),
      endAt: at(11, 6),
      repeatUntil: null,
    })
    expect(updated).toMatchObject({
      id: 'keep',
      shiftTypeId: 'night',
      title: 'Ночь',
      color: '#e0a15a',
      seriesId: 'series',
      seriesIndex: 1,
      startAt: at(2, 22),
      endAt: at(3, 6),
    })
  })

  it('запрещает пересечение с уже стоящей сменой и внутри новой серии', () => {
    const existing = shift({
      id: 'busy',
      title: 'Клиника',
      startAt: at(2, 8),
      endAt: at(2, 16),
    })
    const candidate = shift({
      id: 'next',
      title: 'Больница',
      startAt: at(2, 12),
      endAt: at(2, 20),
    })
    expect(() => assertNoOverlap([existing], [candidate], new Set())).toThrow(
      new JournalError(`Смена пересекается с «Клиника» ${formatShortDay(existing.startAt)} ${formatTime(existing.startAt)}`),
    )
    expect(() => assertNoOverlap([existing], [candidate], new Set(['busy']))).not.toThrow()

    const left = shift({
      id: 'a',
      startAt: at(4, 8),
      endAt: at(4, 16),
    })
    const right = shift({
      id: 'b',
      startAt: at(4, 10),
      endAt: at(4, 12),
    })
    expect(() => assertNoOverlap([], [left, right], new Set())).toThrow(JournalError)
  })
})

import { describe, expect, it } from 'vitest'
import { CalendarDate, Time } from '@internationalized/date'

import {
  addMinutes,
  combineDateTime,
  eachDay,
  formatDayLong,
  formatExportDate,
  formatExportDateTime,
  formatExportTime,
  formatMinutes,
  formatMonth,
  formatShortDay,
  formatTime,
  monthGrid,
  monthPeriod,
  parseDayParam,
  parseMonthParam,
  previousPeriod,
  rangePeriod,
  toIso,
  TZ,
  yearPeriod,
  zonedFromParts,
} from '@/shared/domain/dates'

const november = { year: 2026, month: 11, day: 15 }

describe('dates', () => {
  it('считает границы в Европе/Москве', () => {
    expect(TZ).toBe('Europe/Moscow')
    const period = monthPeriod(november)
    expect(period.startMs).toBe(Date.parse('2026-10-31T21:00:00.000Z'))
    expect(period.endMs).toBe(Date.parse('2026-11-30T21:00:00.000Z'))
    expect(toIso(zonedFromParts({ year: 2026, month: 11, day: 1 }, 8, 0))).toBe('2026-11-01T05:00:00.000Z')
  })

  it('строит год, произвольный диапазон и предыдущий отрезок той же длины', () => {
    const year = yearPeriod({ year: 2026, month: 6, day: 1 })
    expect(year.startMs).toBe(Date.parse('2025-12-31T21:00:00.000Z'))
    expect(year.endMs).toBe(Date.parse('2026-12-31T21:00:00.000Z'))

    const swapped = rangePeriod({ year: 2026, month: 11, day: 20 }, { year: 2026, month: 11, day: 10 })
    expect(swapped.startMs).toBe(Date.parse('2026-11-09T21:00:00.000Z'))
    expect(swapped.endMs).toBe(Date.parse('2026-11-20T21:00:00.000Z'))

    const month = monthPeriod(november)
    const previous = previousPeriod(month)
    expect(previous.endMs).toBe(month.startMs)
    expect(previous.startMs).toBe(month.startMs - (month.endMs - month.startMs))
  })

  it('перечисляет дни месяца и сетку с понедельника', () => {
    const days = eachDay(monthPeriod(november))
    expect(days).toHaveLength(30)
    expect(days[0]?.toString()).toBe('2026-11-01')
    expect(days.at(-1)?.toString()).toBe('2026-11-30')

    const grid = monthGrid({ year: 2026, month: 11, day: 1 })
    expect(grid).toHaveLength(42)
    expect(grid[0]?.toString()).toBe('2026-10-26')
    expect(grid.at(-1)?.toString()).toBe('2026-12-06')
  })

  it('форматирует подписи по-русски', () => {
    const noon = toIso(zonedFromParts(november, 12, 30))
    expect(formatMonth(november)).toBe('Ноябрь 2026')
    expect(formatDayLong({ year: 2026, month: 11, day: 1 })).toBe('Воскресенье, 1 ноября')
    expect(formatShortDay(noon)).toBe('15 нояб.')
    expect(formatTime(toIso(zonedFromParts(november, 8, 5)))).toBe('08:05')
    expect(formatExportDate('2026-11-01T05:00:00.000Z')).toBe('01.11.2026')
    expect(formatExportTime('2026-11-01T05:00:00.000Z')).toBe('08:00')
    expect(formatExportDateTime('2026-11-01T05:00:00.000Z')).toBe('01.11.2026, 08:00:00')
    expect(formatMinutes(0)).toBe('0 ч')
    expect(formatMinutes(60)).toBe('1 ч')
    expect(formatMinutes(90)).toBe('1 ч 30 мин')
  })

  it('склеивает дату со временем и сдвигает на минуты', () => {
    const interval = combineDateTime(
      {
        date: { year: 2026, month: 11, day: 1 },
        time: { hour: 22, minute: 0 },
      },
      {
        date: { year: 2026, month: 11, day: 2 },
        time: { hour: 6, minute: 0 },
      },
    )
    expect(interval.minutes).toBe(8 * 60)
    expect(interval.startAt).toBe('2026-11-01T19:00:00.000Z')
    expect(interval.endAt).toBe('2026-11-02T03:00:00.000Z')

    const next = addMinutes({ year: 2026, month: 11, day: 1 }, { hour: 22, minute: 30 }, 120)
    expect(next.date.toString()).toBe('2026-11-02')
    expect(next.time).toEqual(new Time(0, 30))
  })

  it('разбирает параметры месяца и дня', () => {
    expect(parseMonthParam('2026-11')).toEqual(new CalendarDate(2026, 11, 1))
    expect(parseMonthParam('2026-13')).toBeNull()
    expect(parseMonthParam(11)).toBeNull()
    expect(parseDayParam('2026-11-01')?.toString()).toBe('2026-11-01')
    expect(parseDayParam('2026-02-31')).toBeNull()
    expect(parseDayParam('01.11.2026')).toBeNull()
  })
})

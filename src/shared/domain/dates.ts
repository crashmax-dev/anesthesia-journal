import {
  CalendarDate,
  DateFormatter,
  endOfMonth,
  getLocalTimeZone,
  parseAbsolute,
  parseDate,
  startOfMonth,
  startOfWeek,
  Time,
  toCalendarDate,
  today,
} from '@internationalized/date'
import type { ZonedDateTime } from '@internationalized/date'

export const TZ = getLocalTimeZone()
export const WEEKDAYS = [
  'Пн',
  'Вт',
  'Ср',
  'Чт',
  'Пт',
  'Сб',
  'Вс',
]

const monthFormatter = new DateFormatter('ru-RU', { month: 'long', year: 'numeric' })
const dayFormatter = new DateFormatter('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' })
const shortFormatter = new DateFormatter('ru-RU', { day: 'numeric', month: 'short' })
const timeFormatter = new DateFormatter('ru-RU', { hour: '2-digit', minute: '2-digit' })

export interface Period {
  startMs: number
  endMs: number
}

export interface DayParts {
  year: number
  month: number
  day: number
}

export interface ClockParts {
  hour: number
  minute: number
}

function gregorian(date: DayParts): CalendarDate {
  return new CalendarDate(date.year, date.month, date.day)
}

export function currentMonthDate(): CalendarDate {
  return startOfMonth(today(TZ))
}

export function zonedFromParts(date: DayParts, hour: number, minute: number): ZonedDateTime {
  const local = new Date(date.year, date.month - 1, date.day, hour, minute, 0, 0)
  return parseAbsolute(local.toISOString(), TZ)
}

export function toIso(value: ZonedDateTime): string {
  return value.toAbsoluteString()
}

export function fromIso(iso: string): ZonedDateTime {
  return parseAbsolute(iso, TZ)
}

export function isoMs(iso: string): number {
  return fromIso(iso).toDate().getTime()
}

export function timeOf(value: ZonedDateTime): Time {
  return new Time(value.hour, value.minute)
}

export function nowParts(): { date: CalendarDate, time: Time } {
  const current = parseAbsolute(new Date().toISOString(), TZ)
  return {
    date: toCalendarDate(current),
    time: timeOf(current),
  }
}

export function dayBounds(date: DayParts): Period {
  const day = gregorian(date)
  return {
    startMs: zonedFromParts(day, 0, 0).toDate().getTime(),
    endMs: zonedFromParts(day.add({ days: 1 }), 0, 0).toDate().getTime(),
  }
}

export function monthPeriod(anchor: DayParts): Period {
  const date = gregorian(anchor)
  const start = startOfMonth(date)
  const end = endOfMonth(date).add({ days: 1 })
  return {
    startMs: zonedFromParts(start, 0, 0).toDate().getTime(),
    endMs: zonedFromParts(end, 0, 0).toDate().getTime(),
  }
}

export function yearPeriod(anchor: DayParts): Period {
  const start = new CalendarDate(anchor.year, 1, 1)
  const end = new CalendarDate(anchor.year + 1, 1, 1)
  return {
    startMs: zonedFromParts(start, 0, 0).toDate().getTime(),
    endMs: zonedFromParts(end, 0, 0).toDate().getTime(),
  }
}

export function rangePeriod(start: DayParts, end: DayParts): Period {
  const fromDate = gregorian(start)
  const toDate = gregorian(end)
  const from = fromDate.compare(toDate) <= 0
    ? fromDate
    : toDate
  const to = fromDate.compare(toDate) <= 0
    ? toDate
    : fromDate
  return {
    startMs: zonedFromParts(from, 0, 0).toDate().getTime(),
    endMs: zonedFromParts(to.add({ days: 1 }), 0, 0).toDate().getTime(),
  }
}

export function previousPeriod(period: Period): Period {
  const length = period.endMs - period.startMs
  return {
    startMs: period.startMs - length,
    endMs: period.startMs,
  }
}

export function eachDay(period: Period): CalendarDate[] {
  const last = toCalendarDate(parseAbsolute(new Date(period.endMs - 1).toISOString(), TZ))
  const days: CalendarDate[] = []
  let cursor = toCalendarDate(parseAbsolute(new Date(period.startMs).toISOString(), TZ))
  while (cursor.compare(last) <= 0) {
    days.push(cursor)
    cursor = cursor.add({ days: 1 })
  }
  return days
}

export function monthGrid(anchor: DayParts): CalendarDate[] {
  let cursor = startOfWeek(startOfMonth(gregorian(anchor)), 'ru-RU')
  const days: CalendarDate[] = []
  for (let index = 0; index < 42; index += 1) {
    days.push(cursor as CalendarDate)
    cursor = cursor.add({ days: 1 })
  }
  return days
}

export function formatMonth(date: DayParts): string {
  const label = monthFormatter.format(zonedFromParts(date, 12, 0).toDate()).replace(' г.', '')
  return label.charAt(0).toLocaleUpperCase('ru-RU') + label.slice(1)
}

export function formatDayLong(date: DayParts): string {
  const label = dayFormatter.format(zonedFromParts(date, 12, 0).toDate())
  return label.charAt(0).toLocaleUpperCase('ru-RU') + label.slice(1)
}

export function formatShortDay(iso: string): string {
  return shortFormatter.format(fromIso(iso).toDate())
}

export function formatTime(iso: string): string {
  return timeFormatter.format(fromIso(iso).toDate())
}

export function formatExportDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU')
}

export function formatExportTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
}

export function formatExportDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU')
}

export function formatMinutes(minutes: number): string {
  const rounded = Math.round(minutes)
  const hours = Math.floor(rounded / 60)
  const rest = rounded % 60
  if (rest === 0) return `${hours} ч`
  return `${hours} ч ${rest} мин`
}

export function formatMonthParam(date: DayParts): string {
  return `${date.year}-${String(date.month).padStart(2, '0')}`
}

export function parseMonthParam(value: unknown): CalendarDate | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}$/.test(value)) return null
  const [yearText, monthText] = value.split('-')
  const year = Number(yearText)
  const month = Number(monthText)
  if (!year || month < 1 || month > 12) return null
  return startOfMonth(today(TZ).set({ year, month, day: 1 }))
}

export function parseDayParam(value: unknown): CalendarDate | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  try {
    return parseDate(value)
  } catch {
    return null
  }
}

export function combineDateTime(startParts: { date: DayParts, time: ClockParts }, endParts: { date: DayParts, time: ClockParts }): { startAt: string, endAt: string, minutes: number } {
  const start = zonedFromParts(startParts.date, startParts.time.hour, startParts.time.minute)
  const end = zonedFromParts(endParts.date, endParts.time.hour, endParts.time.minute)
  const minutes = (end.toDate().getTime() - start.toDate().getTime()) / 60000
  return {
    startAt: toIso(start),
    endAt: toIso(end),
    minutes,
  }
}

export function addMinutes(date: DayParts, time: ClockParts, minutes: number): { date: CalendarDate, time: Time } {
  const start = zonedFromParts(date, time.hour, time.minute)
  const next = parseAbsolute(new Date(start.toDate().getTime() + minutes * 60000).toISOString(), TZ)
  return {
    date: toCalendarDate(next),
    time: timeOf(next),
  }
}

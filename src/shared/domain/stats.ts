import { overlapMinutes, overlapsDay } from '@/shared/domain/shifts'
import { eachDay, isoMs, previousPeriod } from '@/shared/domain/dates'
import type { DayParts, Period } from '@/shared/domain/dates'
import type { ServiceEntry, ServiceType, Shift, ShiftType } from '@/shared/db/types'

export interface ServiceStat {
  serviceTypeId: string
  name: string
  color: string
  total: number
  previous: number
}

export interface ShiftTypeStat {
  shiftTypeId: string
  name: string
  color: string
  count: number
  minutes: number
}

export interface Report {
  services: ServiceStat[]
  serviceTotal: number
  previousServiceTotal: number
  shiftCount: number
  previousShiftCount: number
  minutes: number
  previousMinutes: number
  shiftsByType: ShiftTypeStat[]
  daysOff: number
  previousDaysOff: number
  dayCount: number
}

function quantityInPeriod(entries: ServiceEntry[], serviceTypeId: string, period: Period): number {
  return entries.reduce((sum, entry) => {
    if (entry.serviceTypeId !== serviceTypeId) return sum
    const at = isoMs(entry.performedAt)
    if (at < period.startMs || at >= period.endMs) return sum
    return sum + entry.quantity
  }, 0)
}

function shiftStats(shifts: Shift[], types: ShiftType[], period: Period): { count: number, minutes: number, byType: ShiftTypeStat[] } {
  const touching = shifts.filter(shift => overlapMinutes(shift.startAt, shift.endAt, period) > 0)
  const byType = types.map((type) => {
    const own = touching.filter(shift => shift.shiftTypeId === type.id)
    return {
      shiftTypeId: type.id,
      name: type.name,
      color: type.color,
      count: own.length,
      minutes: own.reduce((sum, shift) => sum + overlapMinutes(shift.startAt, shift.endAt, period), 0),
    }
  })
  const known = new Set(types.map(type => type.id))
  const rest = touching.filter(shift => !known.has(shift.shiftTypeId))
  if (rest.length > 0) {
    byType.push({
      shiftTypeId: 'other',
      name: 'Другие',
      color: '#a39eae',
      count: rest.length,
      minutes: rest.reduce((sum, shift) => sum + overlapMinutes(shift.startAt, shift.endAt, period), 0),
    })
  }
  return {
    count: touching.length,
    minutes: touching.reduce((sum, shift) => sum + overlapMinutes(shift.startAt, shift.endAt, period), 0),
    byType: byType.filter(item => item.count > 0),
  }
}

function daysOff(shifts: Shift[], period: Period): number {
  return eachDay(period).filter(day => !shifts.some(shift => overlapsDay(shift.startAt, shift.endAt, day))).length
}

export function buildReport(source: {
  entries: ServiceEntry[]
  serviceTypes: ServiceType[]
  shifts: Shift[]
  shiftTypes: ShiftType[]
}, period: Period): Report {
  const previous = previousPeriod(period)
  const ordered = source.serviceTypes.slice().sort((a, b) => a.sortOrder - b.sortOrder)
  const services = ordered.flatMap((type) => {
    const total = quantityInPeriod(source.entries, type.id, period)
    const prior = quantityInPeriod(source.entries, type.id, previous)
    if (type.archived && total === 0 && prior === 0) return []
    return [
      {
        serviceTypeId: type.id,
        name: type.name,
        color: type.color,
        total,
        previous: prior,
      },
    ]
  })
  const currentShifts = shiftStats(source.shifts, source.shiftTypes, period)
  const priorShifts = shiftStats(source.shifts, source.shiftTypes, previous)
  return {
    services,
    serviceTotal: services.reduce((sum, item) => sum + item.total, 0),
    previousServiceTotal: services.reduce((sum, item) => sum + item.previous, 0),
    shiftCount: currentShifts.count,
    previousShiftCount: priorShifts.count,
    minutes: currentShifts.minutes,
    previousMinutes: priorShifts.minutes,
    shiftsByType: currentShifts.byType,
    daysOff: daysOff(source.shifts, period),
    previousDaysOff: daysOff(source.shifts, previous),
    dayCount: eachDay(period).length,
  }
}

export function countForMonth(entries: ServiceEntry[], typeId: string, period: Period): number {
  return quantityInPeriod(entries, typeId, period)
}

export function entriesOnDate(entries: ServiceEntry[], date: DayParts): ServiceEntry[] {
  return entries
    .filter(entry => overlapsDay(entry.performedAt, null, date))
    .sort((a, b) => isoMs(a.performedAt) - isoMs(b.performedAt))
}

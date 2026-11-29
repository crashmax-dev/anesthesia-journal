import { describe, expect, it } from 'vitest'

import { monthPeriod, toIso, zonedFromParts } from '@/shared/domain/dates'
import { buildReport, countForMonth, entriesOnDate } from '@/shared/domain/stats'
import type { ServiceEntry, ServiceType, Shift, ShiftType } from '@/shared/db/types'

function at(month: number, day: number, hour: number) {
  return toIso(zonedFromParts({ year: 2026, month, day }, hour, 0))
}

function entry(partial: Partial<ServiceEntry> & Pick<ServiceEntry, 'id' | 'serviceTypeId' | 'performedAt' | 'quantity'>): ServiceEntry {
  return {
    patientLastName: 'Иванов',
    createdAt: partial.performedAt,
    updatedAt: partial.performedAt,
    ...partial,
  }
}

const serviceTypes: ServiceType[] = [
  {
    id: 'exams',
    name: 'Осмотры',
    quantityMode: 'counter',
    sortOrder: 0,
    color: '#c4b5fd',
    archived: false,
  },
  {
    id: 'block',
    name: 'Блокада',
    quantityMode: 'single',
    sortOrder: 1,
    color: '#7c5cff',
    archived: false,
  },
  {
    id: 'old',
    name: 'Старая',
    quantityMode: 'single',
    sortOrder: 2,
    color: '#aaaaaa',
    archived: true,
  },
  {
    id: 'kept',
    name: 'Архив с записями',
    quantityMode: 'single',
    sortOrder: 3,
    color: '#e06b8a',
    archived: true,
  },
]

const shiftTypes: ShiftType[] = [
  {
    id: 'day',
    name: 'Дневная',
    color: '#5b8cff',
    defaultDurationMinutes: 480,
  },
]

describe('stats', () => {
  it('собирает отчёт за месяц и равный предыдущий отрезок', () => {
    const period = monthPeriod({ year: 2026, month: 11, day: 1 })
    const shifts: Shift[] = [
      {
        id: 'now',
        shiftTypeId: 'day',
        title: 'День',
        color: '#5b8cff',
        startAt: at(11, 15, 8),
        endAt: at(11, 15, 16),
        seriesId: null,
        seriesIndex: null,
      },
      {
        id: 'edge',
        shiftTypeId: 'day',
        title: 'Ночь',
        color: '#5b8cff',
        startAt: at(11, 30, 20),
        endAt: at(12, 1, 8),
        seriesId: null,
        seriesIndex: null,
      },
      {
        id: 'prior',
        shiftTypeId: 'day',
        title: 'Прошлая',
        color: '#5b8cff',
        startAt: at(10, 15, 8),
        endAt: at(10, 15, 16),
        seriesId: null,
        seriesIndex: null,
      },
      {
        id: 'other',
        shiftTypeId: 'missing',
        title: 'Чужая',
        color: '#111111',
        startAt: at(11, 3, 8),
        endAt: at(11, 3, 12),
        seriesId: null,
        seriesIndex: null,
      },
    ]
    const report = buildReport({
      serviceTypes,
      shiftTypes,
      shifts,
      entries: [
        entry({
          id: 'e1',
          serviceTypeId: 'exams',
          performedAt: at(11, 10, 9),
          quantity: 2,
        }),
        entry({
          id: 'e2',
          serviceTypeId: 'exams',
          performedAt: at(10, 15, 9),
          quantity: 1,
        }),
        entry({
          id: 'e3',
          serviceTypeId: 'block',
          performedAt: at(11, 12, 11),
          quantity: 1,
        }),
        entry({
          id: 'e4',
          serviceTypeId: 'block',
          performedAt: at(10, 1, 11),
          quantity: 4,
        }),
        entry({
          id: 'e5',
          serviceTypeId: 'kept',
          performedAt: at(11, 20, 11),
          quantity: 1,
        }),
      ],
    }, period)

    expect(report.services.map(item => [item.serviceTypeId, item.total, item.previous])).toEqual([
      ['exams', 2, 1],
      ['block', 1, 0],
      ['kept', 1, 0],
    ])
    expect(report.serviceTotal).toBe(4)
    expect(report.previousServiceTotal).toBe(1)
    expect(report.shiftCount).toBe(3)
    expect(report.previousShiftCount).toBe(1)
    expect(report.minutes).toBe(480 + 240 + 240)
    expect(report.previousMinutes).toBe(480)
    expect(report.shiftsByType).toEqual([
      {
        shiftTypeId: 'day',
        name: 'Дневная',
        color: '#5b8cff',
        count: 2,
        minutes: 480 + 240,
      },
      {
        shiftTypeId: 'other',
        name: 'Другие',
        color: '#a39eae',
        count: 1,
        minutes: 240,
      },
    ])
    expect(report.dayCount).toBe(30)
    expect(report.daysOff).toBe(27)
    expect(report.previousDaysOff).toBe(29)
  })

  it('считает количество за период и записи календарного дня', () => {
    const period = monthPeriod({ year: 2026, month: 11, day: 1 })
    const entries = [
      entry({
        id: 'late',
        serviceTypeId: 'exams',
        performedAt: at(11, 2, 18),
        quantity: 1,
      }),
      entry({
        id: 'early',
        serviceTypeId: 'exams',
        performedAt: at(11, 2, 7),
        quantity: 3,
      }),
      entry({
        id: 'other-day',
        serviceTypeId: 'exams',
        performedAt: at(11, 3, 7),
        quantity: 1,
      }),
    ]
    expect(countForMonth(entries, 'exams', period)).toBe(5)
    expect(entriesOnDate(entries, { year: 2026, month: 11, day: 2 }).map(item => item.id)).toEqual(['early', 'late'])
  })
})

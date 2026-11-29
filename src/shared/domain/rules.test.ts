import { describe, expect, it } from 'vitest'

import { applyEvent } from '@/shared/domain/events'
import { JournalError } from '@/shared/domain/error'
import { applyEntry } from '@/shared/domain/entries'
import { toIso, zonedFromParts } from '@/shared/domain/dates'
import { applyShift, removeShift } from '@/shared/domain/shifts'
import { applyShiftType, removeShiftType } from '@/shared/domain/shift-types'
import { applyServiceType, removeServiceType } from '@/shared/domain/services'
import type { JournalPayload, ServiceEntry, ServiceType, Shift, ShiftType } from '@/shared/db/types'

function at(day: number, hour: number, minute = 0) {
  return toIso(zonedFromParts({ year: 2026, month: 11, day }, hour, minute))
}

function payload(partial: Partial<JournalPayload> = {}): JournalPayload {
  return {
    version: 1,
    serviceTypes: [],
    entries: [],
    shiftTypes: [],
    shifts: [],
    events: [],
    ...partial,
  }
}

const block: ServiceType = {
  id: 'block',
  name: 'Блокада',
  quantityMode: 'single',
  sortOrder: 0,
  color: '#7c5cff',
  archived: false,
}

const exams: ServiceType = {
  id: 'exams',
  name: 'Осмотры',
  quantityMode: 'counter',
  sortOrder: 1,
  color: '#c4b5fd',
  archived: false,
}

function entry(partial: Partial<ServiceEntry> & Pick<ServiceEntry, 'id' | 'serviceTypeId'>): ServiceEntry {
  return {
    patientLastName: 'Иванов',
    quantity: 1,
    performedAt: at(2, 9),
    createdAt: at(2, 9),
    updatedAt: at(2, 9),
    ...partial,
  }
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

const dayType: ShiftType = {
  id: 'day',
  name: 'Дневная',
  color: '#5b8cff',
  defaultDurationMinutes: 480,
}

const meta = { now: '2026-11-02T06:00:00.000Z', nextId: 'created' }

describe('journal rules', () => {
  it('сохраняет запись и отвергает чужую услугу, фамилию и количество', () => {
    const source = payload({
      serviceTypes: [block, exams],
    })
    const saved = applyEntry(source, {
      serviceTypeId: 'block',
      patientLastName: '  Петров  ',
      quantity: 4,
      performedAt: at(2, 9),
    }, meta)
    expect(saved.entries[0]).toMatchObject({
      id: 'created',
      patientLastName: 'Петров',
      quantity: 1,
    })
    expect(source.entries).toHaveLength(0)

    const counted = applyEntry(source, {
      serviceTypeId: 'exams',
      patientLastName: 'Сидоров',
      quantity: 3,
      performedAt: at(2, 10),
    }, meta)
    expect(counted.entries[0]?.quantity).toBe(3)

    expect(() => applyEntry(source, {
      serviceTypeId: 'missing',
      patientLastName: 'Петров',
      quantity: 1,
      performedAt: at(2, 9),
    }, meta)).toThrow(new JournalError('Услуга не найдена'))
    expect(() => applyEntry(source, {
      serviceTypeId: 'block',
      patientLastName: 'Петров1',
      quantity: 1,
      performedAt: at(2, 9),
    }, meta)).toThrow(new JournalError('Фамилия может содержать только буквы'))
    expect(() => applyEntry(source, {
      serviceTypeId: 'exams',
      patientLastName: 'Петров',
      quantity: 0,
      performedAt: at(2, 9),
    }, meta)).toThrow(new JournalError('Количество осмотров не меньше 1'))
  })

  it('не меняет режим количества, пока есть записи, и не плодит одинаковые услуги', () => {
    const source = payload({
      serviceTypes: [block],
      entries: [
        entry({ id: 'e1', serviceTypeId: 'block' }),
      ],
    })
    expect(() => applyServiceType(source, {
      id: 'block',
      name: 'Блокада',
      quantityMode: 'counter',
      color: '#7c5cff',
    }, 'unused')).toThrow(new JournalError('Режим количества нельзя сменить: уже есть записи'))
    expect(() => removeServiceType(source, 'block')).toThrow(new JournalError('Есть записи с этой услугой. Ее можно архивировать.'))
    expect(() => applyServiceType(source, {
      name: ' блокада ',
      quantityMode: 'single',
      color: '#111111',
    }, 'next')).toThrow(new JournalError('Такая услуга уже есть'))

    const renamed = applyServiceType(payload({
      serviceTypes: [block],
    }), {
      id: 'block',
      name: 'Блок',
      quantityMode: 'counter',
      color: '#ffffff',
    }, 'unused')
    expect(renamed.serviceTypes[0]).toMatchObject({ name: 'Блок', quantityMode: 'counter' })
  })

  it('проверяет название, длительность, серию и пересечение смены', () => {
    const draft = {
      shiftTypeId: 'day',
      title: '  Ночь  ',
      color: '#e0a15a',
      startAt: at(2, 8),
      endAt: at(2, 16),
      repeatUntil: '2026-11-16' as string | null,
    }
    const created = applyShift(payload(), { draft, editingId: null, scope: 'one' })
    expect(created.shifts).toHaveLength(3)
    expect(created.shifts[0]?.title).toBe('Ночь')
    expect(new Set(created.shifts.map(item => item.seriesId)).size).toBe(1)

    const busy = shift({
      id: 'busy',
      title: 'Клиника',
      startAt: at(9, 8),
      endAt: at(9, 16),
    })
    expect(() => applyShift(payload({
      shifts: [busy],
    }), {
      draft,
      editingId: null,
      scope: 'one',
    })).toThrow(new JournalError(`Смена пересекается с «Клиника» 9 нояб. 08:00`))

    expect(() => applyShift(payload(), {
      draft: { ...draft, title: ' ', repeatUntil: null },
      editingId: null,
      scope: 'one',
    })).toThrow(new JournalError('Введите название'))
    expect(() => applyShift(payload(), {
      draft: {
        ...draft,
        title: 'День',
        startAt: at(2, 16),
        endAt: at(2, 8),
        repeatUntil: null,
      },
      editingId: null,
      scope: 'one',
    })).toThrow(new JournalError('Окончание должно быть позже начала'))
    expect(() => applyShift(payload(), {
      draft: {
        ...draft,
        title: 'День',
        startAt: at(2, 8),
        endAt: at(4, 9),
        repeatUntil: null,
      },
      editingId: null,
      scope: 'one',
    })).toThrow(new JournalError('Длительность смены должна быть от 1 минуты до 48 часов'))

    const series = [
      shift({
        id: 'a',
        startAt: at(2, 8),
        endAt: at(2, 16),
        seriesId: 'series',
        seriesIndex: 0,
      }),
      shift({
        id: 'b',
        startAt: at(9, 8),
        endAt: at(9, 16),
        seriesId: 'series',
        seriesIndex: 1,
      }),
    ]
    const edited = applyShift(payload({ shifts: series }), {
      draft: {
        ...draft,
        title: 'Вечер',
        startAt: at(2, 18),
        endAt: at(2, 22),
        repeatUntil: null,
      },
      editingId: 'a',
      scope: 'following',
    })
    expect(edited.shifts.map(item => item.title)).toEqual(['Вечер', 'Вечер'])
    expect(edited.shifts[0]?.startAt).toBe(at(2, 18))
    expect(edited.shifts[1]?.startAt).toBe(at(9, 18))
    expect(removeShift(payload({ shifts: series }), 'b', 'one').shifts.map(item => item.id)).toEqual(['a'])
  })

  it('хранит правила типа смены и события в одном месте', () => {
    expect(() => applyShiftType(payload(), {
      name: 'Сутки',
      color: '#e0a15a',
      defaultDurationMinutes: 49 * 60,
    }, 'night')).toThrow(new JournalError('Длительность типа смены — от 1 минуты до 48 часов'))
    expect(() => removeShiftType(payload({
      shiftTypes: [dayType],
      shifts: [
        shift({
          id: 'busy',
          startAt: at(2, 8),
          endAt: at(2, 16),
        }),
      ],
    }), 'day')).toThrow(new JournalError('Этот тип уже используется в календаре'))

    const named = applyEvent(payload(), {
      title: '  Планёрка  ',
      startAt: at(2, 9),
      endAt: null,
      allDay: false,
      description: '  текст  ',
      color: '#f0d36a',
    }, 'event')
    expect(named.events[0]).toMatchObject({ title: 'Планёрка', description: 'текст' })
    expect(() => applyEvent(payload(), {
      title: '',
      startAt: at(2, 9),
      endAt: null,
      allDay: false,
      description: '',
      color: '#f0d36a',
    }, 'event')).toThrow(new JournalError('Введите название'))
  })
})

import { readRequired } from '@/shared/domain/text'
import { JournalError } from '@/shared/domain/error'
import { MAX_SHIFT_MINUTES, MIN_SHIFT_MINUTES } from '@/shared/domain/schemas'
import type { JournalPayload, ShiftType } from '@/shared/db/types'

export interface ShiftTypeInput {
  id?: string
  name: string
  color: string
  defaultDurationMinutes: number
}

export function applyShiftType(payload: JournalPayload, input: ShiftTypeInput, nextId: string): JournalPayload {
  const name = readRequired(input.name, 'Введите название смены')
  if (input.defaultDurationMinutes < MIN_SHIFT_MINUTES || input.defaultDurationMinutes > MAX_SHIFT_MINUTES) {
    throw new JournalError('Длительность типа смены — от 1 минуты до 48 часов')
  }
  if (input.id) {
    if (!payload.shiftTypes.some(item => item.id === input.id)) throw new JournalError('Тип смены не найден')
    return {
      ...payload,
      shiftTypes: payload.shiftTypes.map(item => item.id === input.id
        ? {
            ...item,
            name,
            color: input.color,
            defaultDurationMinutes: input.defaultDurationMinutes,
          }
        : item),
    }
  }
  const created: ShiftType = {
    id: nextId,
    name,
    color: input.color,
    defaultDurationMinutes: input.defaultDurationMinutes,
  }
  return {
    ...payload,
    shiftTypes: [...payload.shiftTypes, created],
  }
}

export function removeShiftType(payload: JournalPayload, id: string): JournalPayload {
  if (payload.shifts.some(shift => shift.shiftTypeId === id)) throw new JournalError('Этот тип уже используется в календаре')
  return {
    ...payload,
    shiftTypes: payload.shiftTypes.filter(item => item.id !== id),
  }
}

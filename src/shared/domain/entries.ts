import { readSurname } from '@/shared/domain/text'
import { JournalError } from '@/shared/domain/error'
import type { JournalPayload, ServiceEntry } from '@/shared/db/types'

export interface EntryInput {
  id?: string
  serviceTypeId: string
  patientLastName: string
  quantity: number
  performedAt: string
}

export function applyEntry(
  payload: JournalPayload,
  input: EntryInput,
  meta: { now: string, nextId: string },
): JournalPayload {
  const patientLastName = readSurname(input.patientLastName)
  const type = payload.serviceTypes.find(item => item.id === input.serviceTypeId)
  if (!type) throw new JournalError('Услуга не найдена')
  const quantity = type.quantityMode === 'counter'
    ? input.quantity
    : 1
  if (!Number.isInteger(quantity) || quantity < 1) throw new JournalError('Количество осмотров не меньше 1')
  if (input.id) {
    if (!payload.entries.some(item => item.id === input.id)) throw new JournalError('Запись не найдена')
    return {
      ...payload,
      entries: payload.entries.map(item => item.id === input.id
        ? {
            ...item,
            serviceTypeId: input.serviceTypeId,
            patientLastName,
            quantity,
            performedAt: input.performedAt,
            updatedAt: meta.now,
          }
        : item),
    }
  }
  const created: ServiceEntry = {
    id: meta.nextId,
    serviceTypeId: input.serviceTypeId,
    patientLastName,
    quantity,
    performedAt: input.performedAt,
    createdAt: meta.now,
    updatedAt: meta.now,
  }
  return {
    ...payload,
    entries: [created, ...payload.entries],
  }
}

export function removeEntry(payload: JournalPayload, id: string): JournalPayload {
  return {
    ...payload,
    entries: payload.entries.filter(item => item.id !== id),
  }
}

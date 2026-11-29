import { readRequired } from '@/shared/domain/text'
import { JournalError } from '@/shared/domain/error'
import type { JournalPayload, QuantityMode, ServiceType } from '@/shared/db/types'

export interface ServiceTypeInput {
  id?: string
  name: string
  quantityMode: QuantityMode
  color: string
}

export function applyServiceType(payload: JournalPayload, input: ServiceTypeInput, nextId: string): JournalPayload {
  const name = readRequired(input.name, 'Введите название услуги')
  const duplicate = payload.serviceTypes.find(item => !item.archived && item.name.toLocaleLowerCase('ru-RU') === name.toLocaleLowerCase('ru-RU') && item.id !== input.id)
  if (duplicate) throw new JournalError('Такая услуга уже есть')
  if (input.id) {
    const current = payload.serviceTypes.find(item => item.id === input.id)
    if (!current) throw new JournalError('Услуга не найдена')
    let quantityMode = current.quantityMode
    if (current.quantityMode !== input.quantityMode) {
      if (payload.entries.some(entry => entry.serviceTypeId === current.id)) throw new JournalError('Режим количества нельзя сменить: уже есть записи')
      quantityMode = input.quantityMode
    }
    return {
      ...payload,
      serviceTypes: payload.serviceTypes.map(item => item.id === current.id
        ? {
            ...item,
            name,
            color: input.color,
            quantityMode,
          }
        : item),
    }
  }
  const sortOrder = payload.serviceTypes.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1
  const created: ServiceType = {
    id: nextId,
    name,
    quantityMode: input.quantityMode,
    sortOrder,
    color: input.color,
    archived: false,
  }
  return {
    ...payload,
    serviceTypes: [...payload.serviceTypes, created],
  }
}

export function setServiceArchived(payload: JournalPayload, id: string, archived: boolean): JournalPayload {
  if (!payload.serviceTypes.some(item => item.id === id)) return payload
  return {
    ...payload,
    serviceTypes: payload.serviceTypes.map(item => item.id === id
      ? { ...item, archived }
      : item),
  }
}

export function removeServiceType(payload: JournalPayload, id: string): JournalPayload {
  if (payload.entries.some(entry => entry.serviceTypeId === id)) throw new JournalError('Есть записи с этой услугой. Ее можно архивировать.')
  return {
    ...payload,
    serviceTypes: payload.serviceTypes.filter(item => item.id !== id),
  }
}

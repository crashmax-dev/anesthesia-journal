import { createId } from '@/shared/id'
import type { ServiceType, ShiftType } from '@/shared/db/types'

export const PALETTE = [
  '#7c5cff',
  '#5b8cff',
  '#3dbea0',
  '#e0a15a',
  '#e06b8a',
  '#c4b5fd',
  '#f0d36a',
  '#8fd3ff',
]

export function defaultServiceTypes(): ServiceType[] {
  const items: Array<Pick<ServiceType, 'name' | 'quantityMode' | 'color'>> = [
    { name: 'Блокада', quantityMode: 'single', color: '#7c5cff' },
    { name: 'Общий наркоз', quantityMode: 'single', color: '#5b8cff' },
    { name: 'В/в', quantityMode: 'single', color: '#3dbea0' },
    { name: 'Спинальная', quantityMode: 'single', color: '#e0a15a' },
    { name: 'Эпидуральная', quantityMode: 'single', color: '#e06b8a' },
    { name: 'Осмотры', quantityMode: 'counter', color: '#c4b5fd' },
  ]
  return items.map((item, index) => ({
    id: createId(),
    sortOrder: index,
    archived: false,
    ...item,
  }))
}

export function defaultShiftTypes(): ShiftType[] {
  return [
    {
      id: createId(),
      name: 'Дневная больница',
      color: '#5b8cff',
      defaultDurationMinutes: 8 * 60,
    },
    {
      id: createId(),
      name: 'Клиника',
      color: '#3dbea0',
      defaultDurationMinutes: 12 * 60,
    },
    {
      id: createId(),
      name: 'Больница',
      color: '#e0a15a',
      defaultDurationMinutes: 24 * 60,
    },
  ]
}

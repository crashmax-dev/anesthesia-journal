import { createId } from '@/shared/id'
import { PALETTE } from '@/shared/ui/palette'
import type { QuantityMode, ServiceType, ShiftType } from '@/shared/db/types'

export function defaultServiceTypes(): ServiceType[] {
  const items: Array<{ name: string, quantityMode: QuantityMode, color: string }> = [
    { name: 'Блокада', quantityMode: 'single', color: PALETTE[0] },
    { name: 'Общий наркоз', quantityMode: 'single', color: PALETTE[1] },
    { name: 'В/в', quantityMode: 'single', color: PALETTE[2] },
    { name: 'Спинальная', quantityMode: 'single', color: PALETTE[3] },
    { name: 'Эпидуральная', quantityMode: 'single', color: PALETTE[4] },
    { name: 'Осмотры', quantityMode: 'counter', color: PALETTE[5] },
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
      color: PALETTE[1],
      defaultDurationMinutes: 8 * 60,
    },
    {
      id: createId(),
      name: 'Клиника',
      color: PALETTE[2],
      defaultDurationMinutes: 12 * 60,
    },
    {
      id: createId(),
      name: 'Больница',
      color: PALETTE[3],
      defaultDurationMinutes: 24 * 60,
    },
  ]
}

import type { JournalPayload, ThemeName } from '@/shared/db/types'

import * as v from 'valibot'

export const SurnameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, 'Введите фамилию'),
  v.maxLength(80, 'Слишком длинная фамилия'),
  v.regex(/^[\p{L}\s'’-]+$/u, 'Фамилия может содержать только буквы'),
)

export const PinSchema = v.pipe(
  v.string(),
  v.regex(/^\d{4}$|^\d{6}$/, 'PIN — 4 или 6 цифр'),
)

export const NameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, 'Введите название'),
  v.maxLength(80, 'Слишком длинное название'),
)

const ServiceTypeSchema = v.object({
  id: v.string(),
  name: v.string(),
  quantityMode: v.picklist(['single', 'counter']),
  sortOrder: v.number(),
  color: v.string(),
  archived: v.boolean(),
})

const EntrySchema = v.object({
  id: v.string(),
  serviceTypeId: v.string(),
  patientLastName: v.string(),
  quantity: v.pipe(v.number(), v.integer(), v.minValue(1)),
  performedAt: v.string(),
  createdAt: v.string(),
  updatedAt: v.string(),
})

const ShiftTypeSchema = v.object({
  id: v.string(),
  name: v.string(),
  color: v.string(),
  defaultDurationMinutes: v.pipe(v.number(), v.minValue(1)),
})

const ShiftSchema = v.object({
  id: v.string(),
  shiftTypeId: v.string(),
  title: v.string(),
  color: v.string(),
  startAt: v.string(),
  endAt: v.string(),
  seriesId: v.nullable(v.string()),
  seriesIndex: v.nullable(v.number()),
})

const EventSchema = v.object({
  id: v.string(),
  title: v.string(),
  startAt: v.string(),
  endAt: v.nullable(v.string()),
  allDay: v.boolean(),
  description: v.string(),
  color: v.string(),
})

export const JournalPayloadSchema = v.object({
  version: v.literal(1),
  serviceTypes: v.array(ServiceTypeSchema),
  entries: v.array(EntrySchema),
  shiftTypes: v.array(ShiftTypeSchema),
  shifts: v.array(ShiftSchema),
  events: v.array(EventSchema),
})

const ThemeSchema = v.picklist(['dark', 'light'])

export const BackupSchema = v.variant('encrypted', [
  v.object({
    version: v.literal(1),
    exportedAt: v.string(),
    encrypted: v.literal(false),
    theme: ThemeSchema,
    serviceTypes: v.array(ServiceTypeSchema),
    entries: v.array(EntrySchema),
    shiftTypes: v.array(ShiftTypeSchema),
    shifts: v.array(ShiftSchema),
    events: v.array(EventSchema),
  }),
  v.object({
    version: v.literal(1),
    exportedAt: v.string(),
    encrypted: v.literal(true),
    theme: ThemeSchema,
    salt: v.string(),
    iterations: v.pipe(v.number(), v.integer(), v.minValue(1000)),
    pinLength: v.optional(v.picklist([4, 6])),
    iv: v.string(),
    ciphertext: v.string(),
  }),
])

export type BackupFile = v.InferOutput<typeof BackupSchema>

export function parseJournalPayload(value: unknown): JournalPayload {
  const parsed = v.safeParse(JournalPayloadSchema, value)
  if (!parsed.success) throw new Error('Журнал поврежден')
  return parsed.output
}

export function firstIssue(result: { issues?: { message: string }[] }, fallback: string): string {
  return result.issues?.[0]?.message ?? fallback
}

export function isTheme(value: string): value is ThemeName {
  return value === 'dark' || value === 'light'
}

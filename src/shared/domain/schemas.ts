import * as v from 'valibot'

export const PIN_LENGTHS = [4, 6] as const
export const MIN_SHIFT_MINUTES = 1
export const MAX_SHIFT_MINUTES = 48 * 60

export const PinLengthSchema = v.picklist(PIN_LENGTHS)
export type PinLength = v.InferOutput<typeof PinLengthSchema>

const pinPattern = new RegExp(`^(?:${PIN_LENGTHS.map(length => `\\d{${length}}`).join('|')})$`)

export const SurnameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, 'Введите фамилию'),
  v.maxLength(80, 'Слишком длинная фамилия'),
  v.regex(/^[\p{L}\s'’-]+$/u, 'Фамилия может содержать только буквы'),
)

export const PinSchema = v.pipe(
  v.string(),
  v.regex(pinPattern, 'PIN — 4 или 6 цифр'),
)

export const NameSchema = v.pipe(
  v.string(),
  v.trim(),
  v.minLength(1, 'Введите название'),
  v.maxLength(80, 'Слишком длинное название'),
)

const QuantityModeSchema = v.picklist(['single', 'counter'])
export type QuantityMode = v.InferOutput<typeof QuantityModeSchema>

const ServiceTypeSchema = v.object({
  id: v.string(),
  name: v.string(),
  quantityMode: QuantityModeSchema,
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
  defaultDurationMinutes: v.pipe(v.number(), v.minValue(MIN_SHIFT_MINUTES)),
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

export type ServiceType = v.InferOutput<typeof ServiceTypeSchema>
export type ServiceEntry = v.InferOutput<typeof EntrySchema>
export type ShiftType = v.InferOutput<typeof ShiftTypeSchema>
export type Shift = v.InferOutput<typeof ShiftSchema>
export type CalendarEvent = v.InferOutput<typeof EventSchema>
export type JournalPayload = v.InferOutput<typeof JournalPayloadSchema>

export const ThemeSchema = v.picklist(['dark', 'light'])
export type ThemeName = v.InferOutput<typeof ThemeSchema>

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
    pinLength: v.optional(PinLengthSchema),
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

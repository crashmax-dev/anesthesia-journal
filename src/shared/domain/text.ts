import { JournalError } from '@/shared/domain/error'
import { firstIssue, NameSchema, SurnameSchema } from '@/shared/domain/schemas'

import * as v from 'valibot'

export function readSurname(value: string): string {
  const parsed = v.safeParse(SurnameSchema, value)
  if (!parsed.success) throw new JournalError(firstIssue(parsed, 'Введите фамилию'))
  return parsed.output
}

export function readName(value: string): string {
  const parsed = v.safeParse(NameSchema, value)
  if (!parsed.success) throw new JournalError(firstIssue(parsed, 'Введите название'))
  return parsed.output
}

export function readRequired(value: string, message: string): string {
  const name = value.trim()
  if (!name) throw new JournalError(message)
  return name
}

import { describe, expect, it } from 'vitest'

import {
  BackupSchema,
  firstIssue,
  JournalPayloadSchema,
  MAX_SHIFT_MINUTES,
  MIN_SHIFT_MINUTES,
  NameSchema,
  parseJournalPayload,
  PinSchema,
  SurnameSchema,
} from '@/shared/domain/schemas'
import type { JournalPayload } from '@/shared/db/types'

import * as v from 'valibot'

const payload: JournalPayload = {
  version: 1,
  serviceTypes: [
    {
      id: 's1',
      name: 'Блокада',
      quantityMode: 'single',
      sortOrder: 0,
      color: '#7c5cff',
      archived: false,
    },
  ],
  entries: [
    {
      id: 'e1',
      serviceTypeId: 's1',
      patientLastName: 'Иванов',
      quantity: 1,
      performedAt: '2026-11-01T08:00:00+03:00',
      createdAt: '2026-11-01T08:00:00+03:00',
      updatedAt: '2026-11-01T08:00:00+03:00',
    },
  ],
  shiftTypes: [],
  shifts: [],
  events: [],
}

describe('schemas', () => {
  it('принимает снимок журнала и отвергает повреждённый', () => {
    expect(parseJournalPayload(payload)).toEqual(payload)
    expect(() => parseJournalPayload({ ...payload, version: 2 })).toThrow('Журнал поврежден')
    expect(v.safeParse(JournalPayloadSchema, {
      ...payload,
      entries: [
        { ...payload.entries[0], quantity: 0 },
      ],
    }).success).toBe(false)
  })

  it('различает открытую и зашифрованную копию', () => {
    const plain = v.safeParse(BackupSchema, {
      ...payload,
      exportedAt: '2026-11-01T08:00:00.000Z',
      encrypted: false,
      theme: 'dark',
    })
    expect(plain.success).toBe(true)

    const encrypted = v.safeParse(BackupSchema, {
      version: 1,
      exportedAt: '2026-11-01T08:00:00.000Z',
      encrypted: true,
      theme: 'light',
      salt: 'c2FsdA==',
      iterations: 1000,
      pinLength: 4,
      iv: 'aXY=',
      ciphertext: 'ZGF0YQ==',
    })
    expect(encrypted.success).toBe(true)
    expect(v.safeParse(BackupSchema, {
      version: 1,
      exportedAt: '2026-11-01T08:00:00.000Z',
      encrypted: true,
      theme: 'light',
      salt: 'c2FsdA==',
      iterations: 999,
      iv: 'aXY=',
      ciphertext: 'ZGF0YQ==',
    }).success).toBe(false)
  })

  it('проверяет фамилию, название и PIN', () => {
    expect(v.parse(SurnameSchema, '  Иванов-Петров  ')).toBe('Иванов-Петров')
    expect(firstIssue(v.safeParse(SurnameSchema, ''), 'fallback')).toBe('Введите фамилию')
    expect(firstIssue(v.safeParse(SurnameSchema, 'Иванов1'), 'fallback')).toBe('Фамилия может содержать только буквы')
    expect(firstIssue(v.safeParse(NameSchema, ''), 'fallback')).toBe('Введите название')
    expect(v.parse(PinSchema, '1234')).toBe('1234')
    expect(v.parse(PinSchema, '123456')).toBe('123456')
    expect(firstIssue(v.safeParse(PinSchema, '12345'), 'fallback')).toBe('PIN — 4 или 6 цифр')
    expect(MIN_SHIFT_MINUTES).toBe(1)
    expect(MAX_SHIFT_MINUTES).toBe(48 * 60)
  })
})

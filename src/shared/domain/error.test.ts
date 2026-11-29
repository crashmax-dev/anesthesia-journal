import { describe, expect, it } from 'vitest'

import { JournalError, journalErrorMessage } from '@/shared/domain/error'

describe('journal errors', () => {
  it('показывает сообщение журнала и запасной текст для остальных ошибок', () => {
    expect(journalErrorMessage(new JournalError('Услуга не найдена'), 'Не удалось')).toBe('Услуга не найдена')
    expect(journalErrorMessage(new Error('сеть'), 'Не удалось')).toBe('Не удалось')
  })
})

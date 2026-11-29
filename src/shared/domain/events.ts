import { readName } from '@/shared/domain/text'
import { JournalError } from '@/shared/domain/error'
import type { CalendarEvent, JournalPayload } from '@/shared/db/types'

export interface EventInput {
  id?: string
  title: string
  startAt: string
  endAt: string | null
  allDay: boolean
  description: string
  color: string
}

export function applyEvent(payload: JournalPayload, input: EventInput, nextId: string): JournalPayload {
  const title = readName(input.title)
  const description = input.description.trim()
  if (input.id) {
    if (!payload.events.some(item => item.id === input.id)) throw new JournalError('Событие не найдено')
    return {
      ...payload,
      events: payload.events.map(item => item.id === input.id
        ? {
            ...item,
            title,
            startAt: input.startAt,
            endAt: input.endAt,
            allDay: input.allDay,
            description,
            color: input.color,
          }
        : item),
    }
  }
  const created: CalendarEvent = {
    id: nextId,
    title,
    startAt: input.startAt,
    endAt: input.endAt,
    allDay: input.allDay,
    description,
    color: input.color,
  }
  return {
    ...payload,
    events: [...payload.events, created],
  }
}

export function removeEvent(payload: JournalPayload, id: string): JournalPayload {
  return {
    ...payload,
    events: payload.events.filter(item => item.id !== id),
  }
}

export class JournalError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'JournalError'
  }
}

export function journalErrorMessage(reason: unknown, fallback: string): string {
  return reason instanceof JournalError
    ? reason.message
    : fallback
}

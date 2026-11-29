import type { ThemeName } from '@/shared/db/types'

export function applyTheme(theme: ThemeName) {
  document.documentElement.dataset.theme = theme
  try {
    localStorage.setItem('journal-theme', theme)
  } catch {
    // Тема остается в IndexedDB, если локальное хранилище закрыто.
  }
}

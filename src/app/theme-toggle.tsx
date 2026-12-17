'use client'

import { useId, useSyncExternalStore } from 'react'
import type { ChangeEvent } from 'react'
import {
  THEME_CHOICE_OPTIONS,
  THEME_SELECT_LABEL,
  THEME_STORAGE_KEY,
  applyThemeChoice,
  getThemeStatusText,
  readAppliedTheme,
  toThemeChoice,
} from '../lib/theme'
import type { Theme, ThemeChoice } from '../lib/theme'

// Lê a escolha salva após a montagem. Sem acesso ao armazenamento, mostra 'system'.
function readStoredChoice(): ThemeChoice {
  try {
    return toThemeChoice(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return 'system'
  }
}

const listeners = new Set<() => void>()

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function notifyChoiceChange(): void {
  listeners.forEach((listener) => listener())
}

function getServerChoice(): ThemeChoice {
  return 'system'
}

// Lê o tema efetivamente aplicado (classe 'dark' no elemento raiz). Sem acesso ao DOM, mostra 'light'.
function getAppliedTheme(): Theme {
  try {
    return readAppliedTheme(document.documentElement.classList)
  } catch {
    return 'light'
  }
}

// Snapshot fixo do servidor: evita divergência de hidratação; o valor real é lido após montar.
function getServerTheme(): Theme {
  return 'light'
}

// O servidor não conhece o tema: o select começa em 'system' e reflete a escolha salva após montar.
// O tema da página já está correto pelo script inline do head, antes da pintura.
export function ThemeToggle() {
  // O snapshot do servidor é usado também na hidratação, o que evita divergência entre servidor e cliente.
  const choice = useSyncExternalStore(subscribe, readStoredChoice, getServerChoice)
  // Texto do tema aplicado; atualizado pela mesma store após cada troca.
  const appliedTheme = useSyncExternalStore(subscribe, getAppliedTheme, getServerTheme)
  const selectId = useId()

  function handleChange(event: ChangeEvent<HTMLSelectElement>) {
    const next = toThemeChoice(event.target.value)
    applyThemeChoice(next, {
      storage: {
        setItem: (key, value) => window.localStorage.setItem(key, value),
        removeItem: (key) => window.localStorage.removeItem(key),
      },
      matchMedia: typeof window.matchMedia === 'function'
        ? (query: string) => window.matchMedia(query)
        : undefined,
      classList: document.documentElement.classList,
    })
    notifyChoiceChange()
  }

  return (
    <div className="fixed top-4 right-4 z-10 flex items-center gap-2">
      <label htmlFor={selectId} className="text-sm font-medium text-gray-900 dark:text-gray-100">
        {THEME_SELECT_LABEL}
      </label>
      <select
        id={selectId}
        value={choice}
        onChange={handleChange}
        className="cursor-pointer rounded-md border border-gray-500 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800 dark:focus-visible:outline-blue-400"
      >
        {THEME_CHOICE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <span aria-live="polite" className="text-sm font-medium text-gray-900 dark:text-gray-100">
        {getThemeStatusText(appliedTheme)}
      </span>
    </div>
  )
}

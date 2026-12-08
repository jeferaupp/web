'use client'

import { THEME_STORAGE_KEY } from '../lib/theme'

// O texto vem do CSS (dark:hidden e hidden dark:inline), porque o servidor não conhece o tema.
export function ThemeToggle() {
  function handleClick() {
    const dark = document.documentElement.classList.toggle('dark')
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, dark ? 'dark' : 'light')
    } catch {
      // Sem armazenamento, a escolha vale só até recarregar a página.
    }
  }

  return (
    <button type="button" className="fixed top-4 right-4 z-10 cursor-pointer rounded-md border border-gray-500 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800 dark:focus-visible:outline-blue-400" onClick={handleClick}>
      <span className="dark:hidden">Ativar tema escuro</span>
      <span className="hidden dark:inline">Ativar tema claro</span>
    </button>
  )
}

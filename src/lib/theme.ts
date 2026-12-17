export const THEME_STORAGE_KEY = 'theme'

export type Theme = 'light' | 'dark'

// Escolha do select: 'system' não é gravado; representa a ausência da chave THEME_STORAGE_KEY.
export type ThemeChoice = 'light' | 'dark' | 'system'

// Rótulo acessível do select de tema (exibido como texto visível).
export const THEME_SELECT_LABEL = 'Tema'

// Rótulos únicos de cada tema, reutilizados pelas opções do select e pelo texto de status.
export const THEME_LABELS: Record<Theme, string> = {
  light: 'Claro',
  dark: 'Escuro',
}

// Opções do select, na ordem de exibição.
export const THEME_CHOICE_OPTIONS: ReadonlyArray<{ value: ThemeChoice; label: string }> = [
  { value: 'light', label: THEME_LABELS.light },
  { value: 'dark', label: THEME_LABELS.dark },
  { value: 'system', label: 'Usar tema do sistema' },
]

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)'

// Regra única do tema: o valor salvo vence; sem valor válido, segue o sistema.
export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme {
  if (stored === 'light' || stored === 'dark') return stored
  return prefersDark ? 'dark' : 'light'
}

// Mapeia o valor salvo para a opção do select. Qualquer valor que não seja 'light' ou 'dark'
// (inclusive 'system', vazio, null ou undefined) vira 'system'.
export function toThemeChoice(stored: string | null | undefined): ThemeChoice {
  if (stored === 'light' || stored === 'dark') return stored
  return 'system'
}

export type ThemeStorage = {
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type ThemeClassList = {
  add(name: string): void
  remove(name: string): void
}

// Lê tema efetivamente aplicado pela classe 'dark' do elemento raiz. Tipo separado de ThemeClassList
// para não alterar applyThemeChoice.
export function readAppliedTheme(classList: { contains(name: string): boolean }): Theme {
  return classList.contains('dark') ? 'dark' : 'light'
}

// Texto visível do seletor com o tema aplicado.
export function getThemeStatusText(theme: Theme): string {
  return `Tema atual: ${THEME_LABELS[theme]}`
}

export type ThemeChoiceDeps = {
  storage: ThemeStorage
  // Ausente (undefined) assume claro. Pode lançar; nesse caso também assume claro.
  matchMedia: ((query: string) => { matches: boolean }) | undefined
  classList: ThemeClassList
}

// Aplica a escolha do select: grava ou remove a chave e muda a classe dark na hora.
// Falhas de armazenamento ou de matchMedia não propagam; a classe ainda é aplicada.
export function applyThemeChoice(choice: ThemeChoice, deps: ThemeChoiceDeps): Theme {
  let theme: Theme
  if (choice === 'system') {
    try {
      deps.storage.removeItem(THEME_STORAGE_KEY)
    } catch {
      // Sem armazenamento, a escolha vale só até recarregar a página.
    }
    let prefersDark = false
    try {
      prefersDark = deps.matchMedia ? deps.matchMedia(DARK_SCHEME_QUERY).matches === true : false
    } catch {
      prefersDark = false
    }
    theme = resolveTheme(null, prefersDark)
  } else {
    try {
      deps.storage.setItem(THEME_STORAGE_KEY, choice)
    } catch {
      // Sem armazenamento, a escolha vale só até recarregar a página.
    }
    theme = choice
  }
  if (theme === 'dark') {
    deps.classList.add('dark')
  } else {
    deps.classList.remove('dark')
  }
  return theme
}

// Script inline do <head>: roda antes da pintura e deve espelhar resolveTheme.
// Sem import, sem arrow function e sem let/const, porque vai como texto puro para o navegador.
// Só lê o localStorage e o matchMedia; não grava, não registra listeners e não altera a chave.
export const themeInitScript = `(function () {
  try {
    var stored = null;
    try {
      stored = window.localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    } catch (e) {
      stored = null;
    }
    var prefersDark = false;
    if (window.matchMedia) {
      prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    var dark;
    if (stored === 'light' || stored === 'dark') {
      dark = stored === 'dark';
    } else {
      dark = prefersDark;
    }
    if (dark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();`

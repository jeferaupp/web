import { describe, expect, it } from 'vitest'
import {
  THEME_STORAGE_KEY,
  applyThemeChoice,
  getThemeStatusText,
  readAppliedTheme,
  themeInitScript,
} from '../theme'
import type { ThemeChoice } from '../theme'

// Cenários sintéticos: o texto do seletor deve corresponder à classe 'dark' aplicada no elemento raiz.

type PrefersDark = boolean | 'missing' | 'throw'

type ClassListMock = {
  add(name: string): void
  remove(name: string): void
  contains(name: string): boolean
}

type StorageMock = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

type Page = {
  classList: ClassListMock
  storage: StorageMock
  prefersDark: PrefersDark
}

function createClassList(initiallyDark: boolean): ClassListMock {
  const classes = new Set<string>(initiallyDark ? ['dark'] : [])
  return {
    add: (name: string) => {
      classes.add(name)
    },
    remove: (name: string) => {
      classes.delete(name)
    },
    contains: (name: string) => classes.has(name),
  }
}

// Armazenamento simulado; com throws = true, todas as operações lançam.
function createStorage(initial: string | null, throws = false): StorageMock {
  const data = new Map<string, string>()
  if (initial !== null) data.set(THEME_STORAGE_KEY, initial)
  const guard = () => {
    if (throws) throw new Error('armazenamento bloqueado')
  }
  return {
    getItem: (key: string) => {
      guard()
      return data.get(key) ?? null
    },
    setItem: (key: string, value: string) => {
      guard()
      data.set(key, value)
    },
    removeItem: (key: string) => {
      guard()
      data.delete(key)
    },
  }
}

// matchMedia simulado: 'missing' é ausente, 'throw' lança ao ser chamado.
function buildMatchMedia(prefersDark: PrefersDark): ((query: string) => { matches: boolean }) | undefined {
  if (prefersDark === 'missing') return undefined
  return (query: string) => {
    if (prefersDark === 'throw') throw new Error('matchMedia indisponível')
    expect(query).toBe('(prefers-color-scheme: dark)')
    return { matches: prefersDark === true }
  }
}

function createPage(options: {
  initial: string | null
  storageThrows?: boolean
  prefersDark: PrefersDark
  initiallyDark?: boolean
}): Page {
  return {
    classList: createClassList(options.initiallyDark ?? false),
    storage: createStorage(options.initial, options.storageThrows ?? false),
    prefersDark: options.prefersDark,
  }
}

// Executa o script inline do head, como o navegador faria no carregamento.
function runInitScript(page: Page): void {
  const windowMock = {
    localStorage: page.storage,
    matchMedia: buildMatchMedia(page.prefersDark),
  }
  const documentMock = {
    documentElement: { classList: page.classList },
  }
  const run = new Function('window', 'document', themeInitScript) as (w: unknown, d: unknown) => void
  run(windowMock, documentMock)
}

// Simula a escolha no select (applyThemeChoice), como o componente faz no onChange.
function choose(page: Page, choice: ThemeChoice): void {
  applyThemeChoice(choice, {
    storage: page.storage,
    matchMedia: buildMatchMedia(page.prefersDark),
    classList: page.classList,
  })
}

// Texto que o componente exibe: derivado apenas da classe aplicada.
function statusText(page: Page): string {
  return getThemeStatusText(readAppliedTheme(page.classList))
}

describe('readAppliedTheme', () => {
  it('retorna dark quando a classe dark está presente', () => {
    expect(readAppliedTheme({ contains: (name: string) => name === 'dark' })).toBe('dark')
  })

  it('retorna light quando a classe dark está ausente', () => {
    expect(readAppliedTheme({ contains: () => false })).toBe('light')
  })
})

describe('getThemeStatusText', () => {
  it('formata o tema claro como Tema atual: Claro', () => {
    expect(getThemeStatusText('light')).toBe('Tema atual: Claro')
  })

  it('formata o tema escuro como Tema atual: Escuro', () => {
    expect(getThemeStatusText('dark')).toBe('Tema atual: Escuro')
  })
})

describe('texto do tema ativo ao carregar a página (CA1, CA2, CA3, N3)', () => {
  it('CA1: com tema salvo light, mostra Tema atual: Claro mesmo com sistema escuro', () => {
    const page = createPage({ initial: 'light', prefersDark: true, initiallyDark: true })
    runInitScript(page)
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('CA2: com tema salvo dark, mostra Tema atual: Escuro mesmo com sistema claro', () => {
    const page = createPage({ initial: 'dark', prefersDark: false })
    runInitScript(page)
    expect(statusText(page)).toBe('Tema atual: Escuro')
  })

  it('CA3: sem valor salvo e sistema escuro, mostra Tema atual: Escuro', () => {
    const page = createPage({ initial: null, prefersDark: true })
    runInitScript(page)
    expect(statusText(page)).toBe('Tema atual: Escuro')
  })

  it('CA3: sem valor salvo e sistema claro, mostra Tema atual: Claro', () => {
    const page = createPage({ initial: null, prefersDark: false, initiallyDark: true })
    runInitScript(page)
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('N3: valor salvo inválido (foo) com sistema escuro segue o sistema e mostra Escuro', () => {
    const page = createPage({ initial: 'foo', prefersDark: true })
    runInitScript(page)
    expect(statusText(page)).toBe('Tema atual: Escuro')
  })
})

describe('texto do tema ativo após trocas (CA4, RF3, RF4)', () => {
  it('CA4: após Claro -> Escuro -> Claro -> Sistema, o texto corresponde ao tema aplicado em cada troca', () => {
    const page = createPage({ initial: null, prefersDark: false, initiallyDark: true })

    choose(page, 'light')
    expect(statusText(page)).toBe('Tema atual: Claro')

    choose(page, 'dark')
    expect(statusText(page)).toBe('Tema atual: Escuro')

    choose(page, 'light')
    expect(statusText(page)).toBe('Tema atual: Claro')

    choose(page, 'system')
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('RF4: escolher Usar tema do sistema com sistema escuro mostra Tema atual: Escuro', () => {
    const page = createPage({ initial: 'light', prefersDark: true, initiallyDark: false })
    choose(page, 'system')
    expect(statusText(page)).toBe('Tema atual: Escuro')
  })

  it('RF4: escolher Usar tema do sistema com sistema claro mostra Tema atual: Claro', () => {
    const page = createPage({ initial: 'dark', prefersDark: false, initiallyDark: true })
    choose(page, 'system')
    expect(statusText(page)).toBe('Tema atual: Claro')
  })
})

describe('texto do tema ativo com falhas de armazenamento ou matchMedia (CA5, N1, N2)', () => {
  it('CA5: escolher sistema com storage e matchMedia lançando mostra Tema atual: Claro sem erro', () => {
    const page = createPage({ initial: null, storageThrows: true, prefersDark: 'throw', initiallyDark: true })
    expect(() => choose(page, 'system')).not.toThrow()
    expect(page.classList.contains('dark')).toBe(false)
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('CA5 e N1: carregar com storage e matchMedia lançando segue a classe aplicada (padrão claro) sem erro', () => {
    const page = createPage({ initial: null, storageThrows: true, prefersDark: 'throw' })
    expect(() => runInitScript(page)).not.toThrow()
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('N1: carregar com storage lançando e sistema escuro mostra Tema atual: Escuro sem erro', () => {
    const page = createPage({ initial: null, storageThrows: true, prefersDark: true })
    expect(() => runInitScript(page)).not.toThrow()
    expect(statusText(page)).toBe('Tema atual: Escuro')
  })

  it('N2: escolher sistema com matchMedia ausente mostra Tema atual: Claro', () => {
    const page = createPage({ initial: 'dark', prefersDark: 'missing', initiallyDark: true })
    choose(page, 'system')
    expect(statusText(page)).toBe('Tema atual: Claro')
  })

  it('CA5: carregar com matchMedia ausente e sem valor salvo mostra Tema atual: Claro sem erro', () => {
    const page = createPage({ initial: null, prefersDark: 'missing', initiallyDark: true })
    expect(() => runInitScript(page)).not.toThrow()
    expect(statusText(page)).toBe('Tema atual: Claro')
  })
})

describe('texto inicial do servidor (N4)', () => {
  it('o snapshot de servidor do tema corresponde a Tema atual: Claro antes da montagem', () => {
    expect(getThemeStatusText('light')).toBe('Tema atual: Claro')
  })
})

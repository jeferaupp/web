import { describe, expect, it, vi } from 'vitest'
import {
  THEME_CHOICE_OPTIONS,
  THEME_SELECT_LABEL,
  applyThemeChoice,
  resolveTheme,
  themeInitScript,
  toThemeChoice,
} from './theme'
import type { ThemeChoice } from './theme'

type ScriptCase = {
  storage: string | null | 'throw'
  prefersDark: boolean
  initiallyDark: boolean
  matchMediaMissing?: boolean
}

// Executa o script com window e document simulados, sem tocar nos globais.
// Os espiões de listener devem continuar com zero chamadas (CA 4, N5).
function runScript({ storage, prefersDark, initiallyDark, matchMediaMissing = false }: ScriptCase) {
  const classes = new Set<string>(initiallyDark ? ['dark'] : [])
  const getItemCalls: string[] = []
  const matchMediaCalls: string[] = []
  const writeCalls: string[] = []
  const listenerCalls = vi.fn()

  const classList = {
    add: (name: string) => {
      classes.add(name)
    },
    remove: (name: string) => {
      classes.delete(name)
    },
    toggle: (name: string) => {
      if (classes.has(name)) {
        classes.delete(name)
        return false
      }
      classes.add(name)
      return true
    },
    contains: (name: string) => classes.has(name),
  }

  const windowMock = {
    localStorage: {
      getItem: (key: string) => {
        getItemCalls.push(key)
        if (storage === 'throw') throw new Error('armazenamento bloqueado')
        return storage
      },
      setItem: (key: string) => {
        writeCalls.push(`set:${key}`)
      },
      removeItem: (key: string) => {
        writeCalls.push(`remove:${key}`)
      },
    },
    matchMedia: matchMediaMissing
      ? undefined
      : (query: string) => {
          matchMediaCalls.push(query)
          return {
            matches: prefersDark,
            addEventListener: listenerCalls,
            addListener: listenerCalls,
            removeEventListener: listenerCalls,
            removeListener: listenerCalls,
          }
        },
    addEventListener: listenerCalls,
  }

  const documentMock = {
    documentElement: { classList },
    addEventListener: listenerCalls,
  }

  const run = new Function('window', 'document', themeInitScript) as (w: unknown, d: unknown) => void
  run(windowMock, documentMock)

  return {
    dark: classes.has('dark'),
    getItemCalls,
    matchMediaCalls,
    writeCalls,
    listenerCalls,
  }
}

type ApplyCase = {
  prefersDark: boolean | 'missing' | 'throw'
  storageThrows?: boolean
  initiallyDark: boolean
}

// Executa applyThemeChoice com dependências simuladas e espiões.
function runApply(choice: ThemeChoice, { prefersDark, storageThrows = false, initiallyDark }: ApplyCase) {
  const classes = new Set<string>(initiallyDark ? ['dark'] : [])
  const storageCalls: string[] = []
  const listenerCalls = vi.fn()

  const storage = {
    setItem: vi.fn((key: string, value: string) => {
      storageCalls.push(`set:${key}=${value}`)
      if (storageThrows) throw new Error('armazenamento bloqueado')
    }),
    removeItem: vi.fn((key: string) => {
      storageCalls.push(`remove:${key}`)
      if (storageThrows) throw new Error('armazenamento bloqueado')
    }),
  }

  const matchMediaSpy = vi.fn((query: string) => {
    if (prefersDark === 'throw') throw new Error('matchMedia indisponível')
    return {
      matches: prefersDark === true,
      addEventListener: listenerCalls,
      addListener: listenerCalls,
      removeEventListener: listenerCalls,
      removeListener: listenerCalls,
    }
  })

  const matchMedia = prefersDark === 'missing' ? undefined : matchMediaSpy

  const theme = applyThemeChoice(choice, {
    storage,
    matchMedia,
    classList: {
      add: (name: string) => {
        classes.add(name)
      },
      remove: (name: string) => {
        classes.delete(name)
      },
    },
  })

  return {
    theme,
    dark: classes.has('dark'),
    storage,
    storageCalls,
    matchMediaSpy,
    listenerCalls,
  }
}

describe('resolveTheme', () => {
  it('salvo dark com sistema claro resolve dark', () => {
    expect(resolveTheme('dark', false)).toBe('dark')
  })

  it('salvo light com sistema escuro resolve light', () => {
    expect(resolveTheme('light', true)).toBe('light')
  })

  it('sem valor salvo com sistema escuro resolve dark', () => {
    expect(resolveTheme(null, true)).toBe('dark')
  })

  it('sem valor salvo com sistema claro resolve light', () => {
    expect(resolveTheme(null, false)).toBe('light')
  })

  it('valor inválido com sistema escuro resolve dark', () => {
    expect(resolveTheme('blue', true)).toBe('dark')
  })

  it('valor inválido com sistema claro resolve light', () => {
    expect(resolveTheme('blue', false)).toBe('light')
  })

  it('valor vazio com sistema escuro resolve dark', () => {
    expect(resolveTheme('', true)).toBe('dark')
  })

  it('valor system (não gravado pelo produto) com sistema claro resolve light', () => {
    expect(resolveTheme('system', false)).toBe('light')
  })

  it('valor system (não gravado pelo produto) com sistema escuro resolve dark', () => {
    expect(resolveTheme('system', true)).toBe('dark')
  })
})

describe('toThemeChoice', () => {
  it('light mapeia para light', () => {
    expect(toThemeChoice('light')).toBe('light')
  })

  it('dark mapeia para dark', () => {
    expect(toThemeChoice('dark')).toBe('dark')
  })

  it('null mapeia para system', () => {
    expect(toThemeChoice(null)).toBe('system')
  })

  it('undefined mapeia para system', () => {
    expect(toThemeChoice(undefined)).toBe('system')
  })

  it('vazio mapeia para system', () => {
    expect(toThemeChoice('')).toBe('system')
  })

  it('system mapeia para system', () => {
    expect(toThemeChoice('system')).toBe('system')
  })

  it('valor inválido mapeia para system', () => {
    expect(toThemeChoice('blue')).toBe('system')
  })
})

describe('THEME_CHOICE_OPTIONS e THEME_SELECT_LABEL', () => {
  it('tem exatamente três opções, na ordem Claro, Escuro, Usar tema do sistema', () => {
    expect(THEME_CHOICE_OPTIONS).toHaveLength(3)
    expect(THEME_CHOICE_OPTIONS.map((option) => option.value)).toEqual(['light', 'dark', 'system'])
    expect(THEME_CHOICE_OPTIONS.map((option) => option.label)).toEqual([
      'Claro',
      'Escuro',
      'Usar tema do sistema',
    ])
  })

  it('rótulo do select não é vazio', () => {
    expect(THEME_SELECT_LABEL.trim().length).toBeGreaterThan(0)
  })
})

describe('applyThemeChoice', () => {
  it('light grava light, aplica a classe dark e não lê matchMedia', () => {
    const result = runApply('light', { prefersDark: false, initiallyDark: true })
    expect(result.theme).toBe('light')
    expect(result.storageCalls).toEqual(['set:theme=light'])
    expect(result.dark).toBe(false)
    expect(result.matchMediaSpy).not.toHaveBeenCalled()
  })

  it('dark grava dark e aplica a classe dark', () => {
    const result = runApply('dark', { prefersDark: false, initiallyDark: false })
    expect(result.theme).toBe('dark')
    expect(result.storageCalls).toEqual(['set:theme=dark'])
    expect(result.dark).toBe(true)
  })

  it('system remove a chave e aplica a preferência escura, com uma única leitura de matchMedia', () => {
    const result = runApply('system', { prefersDark: true, initiallyDark: false })
    expect(result.theme).toBe('dark')
    expect(result.storageCalls).toEqual(['remove:theme'])
    expect(result.dark).toBe(true)
    expect(result.matchMediaSpy).toHaveBeenCalledTimes(1)
    expect(result.matchMediaSpy).toHaveBeenCalledWith('(prefers-color-scheme: dark)')
  })

  it('system remove a chave e aplica a preferência clara, com uma única leitura de matchMedia', () => {
    const result = runApply('system', { prefersDark: false, initiallyDark: true })
    expect(result.theme).toBe('light')
    expect(result.storageCalls).toEqual(['remove:theme'])
    expect(result.dark).toBe(false)
    expect(result.matchMediaSpy).toHaveBeenCalledTimes(1)
  })

  it('system com matchMedia ausente assume claro', () => {
    const result = runApply('system', { prefersDark: 'missing', initiallyDark: true })
    expect(result.theme).toBe('light')
    expect(result.dark).toBe(false)
  })

  it('system com matchMedia que lança assume claro sem propagar erro', () => {
    const result = runApply('system', { prefersDark: 'throw', initiallyDark: true })
    expect(result.theme).toBe('light')
    expect(result.dark).toBe(false)
  })

  it('setItem que lança não propaga erro e a classe ainda muda', () => {
    const result = runApply('dark', { prefersDark: false, storageThrows: true, initiallyDark: false })
    expect(result.theme).toBe('dark')
    expect(result.dark).toBe(true)
  })

  it('removeItem que lança não propaga erro e a classe ainda muda para a preferência do sistema', () => {
    const result = runApply('system', { prefersDark: true, storageThrows: true, initiallyDark: false })
    expect(result.theme).toBe('dark')
    expect(result.dark).toBe(true)
  })

  it('não registra nenhum listener de matchMedia, window ou document', () => {
    const result = runApply('system', { prefersDark: true, initiallyDark: false })
    expect(result.listenerCalls).not.toHaveBeenCalled()
  })
})

describe('themeInitScript', () => {
  it('salvo dark com sistema claro deixa a classe dark', () => {
    const result = runScript({ storage: 'dark', prefersDark: false, initiallyDark: false })
    expect(result.dark).toBe(true)
  })

  it('salvo light com sistema escuro remove a classe dark', () => {
    const result = runScript({ storage: 'light', prefersDark: true, initiallyDark: true })
    expect(result.dark).toBe(false)
  })

  it('sem valor salvo com sistema escuro adiciona a classe dark', () => {
    const result = runScript({ storage: null, prefersDark: true, initiallyDark: false })
    expect(result.dark).toBe(true)
  })

  it('sem valor salvo com sistema claro remove a classe dark', () => {
    const result = runScript({ storage: null, prefersDark: false, initiallyDark: true })
    expect(result.dark).toBe(false)
  })

  it('getItem que lança com sistema escuro adiciona a classe dark sem lançar', () => {
    const result = runScript({ storage: 'throw', prefersDark: true, initiallyDark: false })
    expect(result.dark).toBe(true)
  })

  it('getItem que lança com sistema claro remove a classe dark sem lançar', () => {
    const result = runScript({ storage: 'throw', prefersDark: false, initiallyDark: true })
    expect(result.dark).toBe(false)
  })

  it('lê a chave theme e a query de prefers-color-scheme', () => {
    const result = runScript({ storage: null, prefersDark: false, initiallyDark: false })
    expect(result.getItemCalls).toEqual(['theme'])
    expect(result.matchMediaCalls).toEqual(['(prefers-color-scheme: dark)'])
  })

  it('valor inválido (blue) com sistema escuro adiciona a classe dark', () => {
    const result = runScript({ storage: 'blue', prefersDark: true, initiallyDark: false })
    expect(result.dark).toBe(true)
  })

  it('valor vazio com sistema claro remove a classe dark', () => {
    const result = runScript({ storage: '', prefersDark: false, initiallyDark: true })
    expect(result.dark).toBe(false)
  })

  it('valor system com sistema escuro segue o sistema e adiciona a classe dark', () => {
    const result = runScript({ storage: 'system', prefersDark: true, initiallyDark: false })
    expect(result.dark).toBe(true)
  })

  it('matchMedia ausente assume claro e não lança', () => {
    const result = runScript({ storage: null, prefersDark: true, initiallyDark: true, matchMediaMissing: true })
    expect(result.dark).toBe(false)
  })

  it('não grava no localStorage', () => {
    const result = runScript({ storage: 'blue', prefersDark: true, initiallyDark: false })
    expect(result.writeCalls).toEqual([])
  })

  it('não registra nenhum listener (CA 4, N5)', () => {
    const result = runScript({ storage: null, prefersDark: true, initiallyDark: false })
    expect(result.listenerCalls).not.toHaveBeenCalled()
  })
})

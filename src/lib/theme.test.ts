import { describe, expect, it } from 'vitest'
import { resolveTheme, themeInitScript } from './theme'

type ScriptCase = {
  storage: string | null | 'throw'
  prefersDark: boolean
  initiallyDark: boolean
}

// Executa o script com window e document simulados, sem tocar nos globais.
function runScript({ storage, prefersDark, initiallyDark }: ScriptCase) {
  const classes = new Set<string>(initiallyDark ? ['dark'] : [])
  const getItemCalls: string[] = []
  const matchMediaCalls: string[] = []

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
    },
    matchMedia: (query: string) => {
      matchMediaCalls.push(query)
      return { matches: prefersDark }
    },
  }

  const documentMock = { documentElement: { classList } }

  const run = new Function('window', 'document', themeInitScript) as (w: unknown, d: unknown) => void
  run(windowMock, documentMock)

  return { dark: classes.has('dark'), getItemCalls, matchMediaCalls }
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
})

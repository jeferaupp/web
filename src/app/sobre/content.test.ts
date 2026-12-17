import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { ABOUT_CONTENT } from './content'

describe('ABOUT_CONTENT', () => {
  it('define o título da página', () => {
    expect(ABOUT_CONTENT.title).toBe('Sobre o projeto')
  })

  it('define o texto de demonstração', () => {
    expect(ABOUT_CONTENT.body).toBe(
      'Esta aplicação é uma demonstração, criada apenas para fins de exemplo. Nenhum dado real é usado.',
    )
  })

  it('define o rótulo e o destino do link de volta ao login', () => {
    expect(ABOUT_CONTENT.backLabel).toBe('Voltar para o login')
    expect(ABOUT_CONTENT.backHref).toBe('/login')
  })

  it('liga metadata.title à constante (leitura do fonte, sem importar page.tsx)', () => {
    const source = readFileSync(join(__dirname, 'page.tsx'), 'utf8')
    expect(source).toContain('title: ABOUT_CONTENT.title')
  })
})

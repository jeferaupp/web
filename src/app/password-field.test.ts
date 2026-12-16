import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PasswordField } from './password-field'

function render(visible: boolean, disabled = false) {
  return renderToStaticMarkup(
    createElement(PasswordField, { autoComplete: 'current-password', visible, disabled, onToggle: () => {} }),
  )
}

describe('PasswordField', () => {
  it('começa oculto e oferece mostrar a senha sem enviar o formulário', () => {
    const html = render(false)
    expect(html).toContain('type="password"')
    expect(html).toContain('type="button"')
    expect(html).toContain('aria-label="Mostrar senha"')
  })

  it('visível mostra o texto e oferece ocultar', () => {
    const html = render(true)
    expect(html).toContain('type="text"')
    expect(html).toContain('aria-label="Ocultar senha"')
  })

  it('desabilita o controle durante o envio', () => {
    expect(render(false, true)).toContain('disabled=""')
  })
})

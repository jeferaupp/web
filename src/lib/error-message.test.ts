import { describe, expect, it } from 'vitest'
import { errorMessages } from './error-message'

describe('errorMessages', () => {
  it('message string', () => {
    expect(errorMessages({ statusCode: 409, message: 'Este e-mail já está cadastrado.' })).toEqual([
      'Este e-mail já está cadastrado.',
    ])
  })

  it('message lista', () => {
    expect(errorMessages({ message: ['name should not be empty', '', 'email must be an email'] })).toEqual([
      'name should not be empty',
      'email must be an email',
    ])
  })

  it('corpo sem message usa o texto padrão', () => {
    expect(errorMessages({ statusCode: 500 })).toEqual(['Não foi possível concluir. Tente novamente.'])
    expect(errorMessages(null)).toEqual(['Não foi possível concluir. Tente novamente.'])
  })
})

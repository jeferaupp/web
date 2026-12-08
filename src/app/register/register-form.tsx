'use client'

import { useState, type FormEvent } from 'react'
import { errorMessages } from '../../lib/error-message'
import { NETWORK_ERROR_MESSAGE } from '../../lib/messages'

export function RegisterForm() {
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setErrors([])

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.get('name'),
          email: data.get('email'),
          password: data.get('password'),
        }),
      })
      if (response.status === 201) {
        // Carga completa: a tela de login não deve reaproveitar cache do roteador cliente.
        window.location.assign('/login')
        return
      }
      const body = await response.json().catch(() => null)
      setErrors(errorMessages(body))
    } catch {
      setErrors([NETWORK_ERROR_MESSAGE])
    }
    setPending(false)
  }

  return (
    <>
      <form method="post" onSubmit={handleSubmit}>
        <div>
          <label htmlFor="name">Nome</label>
          <input id="name" name="name" type="text" autoComplete="name" required />
        </div>
        <div>
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password">Senha</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </div>
        <button type="submit" disabled={pending}>
          {pending ? 'Criando conta' : 'Criar conta'}
        </button>
      </form>
      {errors.length > 0 && (
        <div role="alert">
          {errors.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      <p>
        <a href="/login">Entrar</a>
      </p>
    </>
  )
}

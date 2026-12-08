'use client'

import { useState, type FormEvent } from 'react'
import { errorMessages } from '../../lib/error-message'
import { NETWORK_ERROR_MESSAGE } from '../../lib/messages'

export function LoginForm() {
  const [pending, setPending] = useState(false)
  const [errors, setErrors] = useState<string[]>([])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setPending(true)
    setErrors([])

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.get('email'), password: data.get('password') }),
      })
      if (response.status === 200) {
        // Carga completa: o cache do roteador cliente não guarda a página protegida.
        window.location.assign('/')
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
          <label htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div>
          <label htmlFor="password">Senha</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        <button type="submit" disabled={pending}>
          {pending ? 'Entrando' : 'Entrar'}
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
        <a href="/register">Criar conta</a>
      </p>
    </>
  )
}

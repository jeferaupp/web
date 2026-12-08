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
      <form method="post" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-900" htmlFor="name">Nome</label>
          <input id="name" name="name" type="text" autoComplete="name" required className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-900" htmlFor="email">E-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700" />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-sm font-medium text-gray-900" htmlFor="password">Senha</label>
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          />
        </div>
        <button type="submit" className="w-full cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60" disabled={pending}>
          {pending ? 'Criando conta' : 'Criar conta'}
        </button>
      </form>
      {errors.length > 0 && (
        <div role="alert" className="mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800">
          {errors.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      <p className="mt-6 text-sm text-gray-900">
        <a className="rounded-sm text-gray-900 underline underline-offset-2 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700" href="/login">Entrar</a>
      </p>
    </>
  )
}

'use client'

import { useState } from 'react'
import { LOGOUT_ERROR_MESSAGE } from '../lib/messages'

export function LogoutButton() {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleClick() {
    setPending(true)
    setError(null)

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (response.status === 204) {
        // Carga completa: o cache do roteador cliente não guarda a página protegida.
        window.location.assign('/login')
        return
      }
    } catch {
      // Erro de rede cai na mensagem abaixo, igual a uma resposta sem sucesso.
    }
    setError(LOGOUT_ERROR_MESSAGE)
    setPending(false)
  }

  return (
    <>
      <button type="button" onClick={handleClick} className="cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 mt-6 w-full dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-300 dark:focus-visible:outline-blue-400" disabled={pending}>
        {pending ? 'Saindo' : 'Sair'}
      </button>
      {error !== null && (
        <div role="alert" className="mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
          <p>{error}</p>
        </div>
      )}
    </>
  )
}

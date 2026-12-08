import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser, SESSION_COOKIE } from '../lib/session'
import { LogoutButton } from './logout-button'

// Área protegida: a verificação roda a cada requisição, no servidor.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const store = await cookies()
  const user = await getSessionUser(store.get(SESSION_COOKIE)?.value)
  // Fica fora de try/catch: redirect() funciona lançando exceção.
  if (!user) redirect('/login')

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900">
        <h1 className="mb-6 text-2xl font-semibold text-gray-900 dark:text-gray-100">Área protegida</h1>
        <p className="text-base text-gray-900 dark:text-gray-100">Olá, {user.name}</p>
        <LogoutButton />
      </div>
    </main>
  )
}

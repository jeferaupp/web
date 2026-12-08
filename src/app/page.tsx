import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { getSessionUser, SESSION_COOKIE } from '../lib/session'

// Área protegida: a verificação roda a cada requisição, no servidor.
export const dynamic = 'force-dynamic'

export default async function HomePage() {
  const store = await cookies()
  const user = await getSessionUser(store.get(SESSION_COOKIE)?.value)
  // Fica fora de try/catch: redirect() funciona lançando exceção.
  if (!user) redirect('/login')

  return (
    <main>
      <h1>Área protegida</h1>
      <p>Olá, {user.name}</p>
    </main>
  )
}

import { callApi, isUser, toUser, type User } from './api'

export const SESSION_COOKIE = 'session'

// Qualquer falha (sem token, 401, api fora do ar, corpo estranho) vira null: "sem sessão".
export async function getSessionUser(token: string | undefined): Promise<User | null> {
  if (!token) return null

  let result
  try {
    result = await callApi('/auth/me', { method: 'GET', token })
  } catch {
    return null
  }
  if (result.status === 200 && isUser(result.body)) return toUser(result.body)
  return null
}

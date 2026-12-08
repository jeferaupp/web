// Respostas de erro no formato do contrato: { statusCode, message, error }.
export function errorResponse(status: 400 | 502, message: string): Response {
  const error = status === 400 ? 'Bad Request' : 'Bad Gateway'
  return Response.json({ statusCode: status, message, error }, { status })
}

// Devolve null para JSON inválido, null, array ou primitivo: só objeto passa.
export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null> {
  let value: unknown
  try {
    value = JSON.parse(await request.text())
  } catch {
    return null
  }
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function pick(source: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const key of keys) {
    if (key in source) result[key] = source[key]
  }
  return result
}

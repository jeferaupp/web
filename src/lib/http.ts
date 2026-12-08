const ERROR_NAMES: Record<400 | 415 | 502, string> = {
  400: 'Bad Request',
  415: 'Unsupported Media Type',
  502: 'Bad Gateway',
}

// Respostas de erro no formato do contrato: { statusCode, message, error }.
export function errorResponse(status: 400 | 415 | 502, message: string): Response {
  return Response.json({ statusCode: status, message, error: ERROR_NAMES[status] }, { status })
}

// Só application/json passa; o CSRF por text/plain ou formulário cai aqui antes de ler o corpo.
export function hasJsonContentType(request: Request): boolean {
  const contentType = request.headers.get('content-type')
  if (contentType === null) return false
  const mediaType = contentType.split(';')[0].trim().toLowerCase()
  return mediaType === 'application/json'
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

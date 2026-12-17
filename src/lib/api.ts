// Único módulo do servidor que fala com a api. Nunca importar nas telas (o Next empacotaria para o navegador).

export type User = { id: string; name: string; email: string }

export type ApiResponse = { status: number; body: unknown }

const DEFAULT_API_URL = 'http://api:3000'
const DEVELOPMENT_API_URL = 'http://127.0.0.1:3000'

// Lido a cada chamada, não no import: a variável pode mudar entre testes e execuções.
export function apiBaseUrl(): string {
  const url = process.env.API_INTERNAL_URL ||
    (process.env.NODE_ENV === 'development' ? DEVELOPMENT_API_URL : DEFAULT_API_URL)
  return url.replace(/\/$/, '')
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

export async function callApi(
  path: string,
  options: { method: 'GET' | 'POST'; json?: Record<string, unknown>; token?: string; clientIp?: string },
): Promise<ApiResponse> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.json !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  // Envia um único endereço, o do par TCP, e nunca repassa cabeçalho de IP do navegador.
  if (options.clientIp) headers['X-Forwarded-For'] = options.clientIp

  // Erro de rede, DNS ou timeout sai como exceção: quem chama decide a resposta.
  const response = await fetch(apiBaseUrl() + path, {
    method: options.method,
    headers,
    body: options.json === undefined ? undefined : JSON.stringify(options.json),
    cache: 'no-store',
    signal: AbortSignal.timeout(5000),
  })
  const text = await response.text()
  return { status: response.status, body: text ? parseJson(text) : null }
}

export function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return typeof user.id === 'string' && typeof user.name === 'string' && typeof user.email === 'string'
}

// Copia só os campos do contrato: nada além de id, name e email chega ao navegador.
export function toUser(value: User): User {
  return { id: value.id, name: value.name, email: value.email }
}

export function isErrorBody(value: unknown): boolean {
  if (typeof value !== 'object' || value === null) return false
  const message = (value as Record<string, unknown>).message
  if (typeof message === 'string') return message.length > 0
  return Array.isArray(message) && message.length > 0 && message.every((item) => typeof item === 'string')
}

// Valor gravado pelo preload src/server/client-ip.cjs: é o único IP confiável para a api.
export const CLIENT_IP_HEADER = 'x-web-client-ip'

// Mesma chave que o preload grava em globalThis: o registro vem do processo, nunca da requisição.
export const CLIENT_IP_ACTIVE_KEY = Symbol.for('web.clientIp.active')

// Lê só o cabeçalho interno: cabeçalhos de IP enviados pelo navegador nunca entram aqui.
// Sem o registro do preload (ex.: next dev) o cabeçalho é ignorado, mesmo que venha preenchido.
export function clientIpFrom(request: Request): string | null {
  if ((globalThis as Record<symbol, unknown>)[CLIENT_IP_ACTIVE_KEY] !== true) return null
  const value = request.headers.get(CLIENT_IP_HEADER)
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

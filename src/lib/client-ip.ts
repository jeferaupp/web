// Valor gravado pelo preload src/server/client-ip.cjs: é o único IP confiável para a api.
export const CLIENT_IP_HEADER = 'x-web-client-ip'

// Lê só o cabeçalho interno: cabeçalhos de IP enviados pelo navegador nunca entram aqui.
export function clientIpFrom(request: Request): string | null {
  const value = request.headers.get(CLIENT_IP_HEADER)
  if (value === null) return null
  const trimmed = value.trim()
  return trimmed === '' ? null : trimmed
}

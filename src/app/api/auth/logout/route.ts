import { errorResponse, hasJsonContentType } from '../../../../lib/http'
import { UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import { SESSION_COOKIE } from '../../../../lib/session'

// Logout só expira o cookie, com os mesmos atributos do login; o token não é revogado na api.
// O Content-Type JSON barra o logout forçado por outro site (formulário ou text/plain). O corpo não é lido.
export async function POST(request: Request): Promise<Response> {
  if (!hasJsonContentType(request)) return errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)
  const cookie = `${SESSION_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
  return new Response(null, { status: 204, headers: { 'Set-Cookie': cookie } })
}

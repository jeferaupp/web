import { callApi, isErrorBody, isUser, toUser, type ApiResponse, type User } from '../../../../lib/api'
import { clientIpFrom } from '../../../../lib/client-ip'
import { API_UNAVAILABLE_MESSAGE, INVALID_BODY_MESSAGE, UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import { errorResponse, hasJsonContentType, pick, readJsonObject } from '../../../../lib/http'

type LoginBody = { accessToken: string; user: User }

function isLoginBody(value: unknown): value is LoginBody {
  if (typeof value !== 'object' || value === null) return false
  const body = value as Record<string, unknown>
  return typeof body.accessToken === 'string' && body.accessToken.length > 0 && isUser(body.user)
}

// O accessToken da api fica só no cookie HttpOnly e sempre Secure: o corpo da resposta não o leva.
// Só application/json entra: o login CSRF por text/plain ou formulário sai com 415.
// O IP do par TCP vai à api em X-Forwarded-For, para contar tentativas por origem; o 429 da api é repassado.
export async function POST(request: Request): Promise<Response> {
  if (!hasJsonContentType(request)) return errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)
  const body = await readJsonObject(request)
  if (body === null) return errorResponse(400, INVALID_BODY_MESSAGE)

  let result: ApiResponse
  try {
    result = await callApi('/auth/login', {
      method: 'POST',
      json: pick(body, ['email', 'password']),
      clientIp: clientIpFrom(request) ?? undefined,
    })
  } catch {
    return errorResponse(502, API_UNAVAILABLE_MESSAGE)
  }

  const { status, body: apiBody } = result
  if (status === 200 && isLoginBody(apiBody)) {
    const cookie = `session=${encodeURIComponent(apiBody.accessToken)}; Path=/; HttpOnly; Secure; SameSite=Lax`
    return Response.json(
      { user: toUser(apiBody.user) },
      { status: 200, headers: { 'Set-Cookie': cookie } },
    )
  }
  if ((status === 400 || status === 401 || status === 429) && isErrorBody(apiBody)) {
    return Response.json(apiBody, { status })
  }
  return errorResponse(502, API_UNAVAILABLE_MESSAGE)
}

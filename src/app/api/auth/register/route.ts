import { callApi, isErrorBody, isUser, toUser, type ApiResponse } from '../../../../lib/api'
import { clientIpFrom } from '../../../../lib/client-ip'
import { API_UNAVAILABLE_MESSAGE, INVALID_BODY_MESSAGE, UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import { errorResponse, hasJsonContentType, pick, readJsonObject } from '../../../../lib/http'

// Cadastro não cria sessão: o navegador segue para /login.
// O IP do par TCP vai à api em X-Forwarded-For, para contar tentativas por origem; o 429 da api é repassado.
export async function POST(request: Request): Promise<Response> {
  if (!hasJsonContentType(request)) return errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)
  const body = await readJsonObject(request)
  if (body === null) return errorResponse(400, INVALID_BODY_MESSAGE)

  let result: ApiResponse
  try {
    result = await callApi('/auth/register', {
      method: 'POST',
      json: pick(body, ['name', 'email', 'password']),
      clientIp: clientIpFrom(request) ?? undefined,
    })
  } catch {
    return errorResponse(502, API_UNAVAILABLE_MESSAGE)
  }

  const { status, body: apiBody } = result
  if (status === 201 && isUser(apiBody)) {
    return Response.json(toUser(apiBody), { status: 201 })
  }
  if ((status === 400 || status === 409 || status === 429) && isErrorBody(apiBody)) {
    return Response.json(apiBody, { status })
  }
  return errorResponse(502, API_UNAVAILABLE_MESSAGE)
}

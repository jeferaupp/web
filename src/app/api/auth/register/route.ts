import { callApi, isErrorBody, isUser, toUser, type ApiResponse } from '../../../../lib/api'
import { API_UNAVAILABLE_MESSAGE, INVALID_BODY_MESSAGE } from '../../../../lib/messages'
import { errorResponse, pick, readJsonObject } from '../../../../lib/http'

// Cadastro não cria sessão: o navegador segue para /login.
export async function POST(request: Request): Promise<Response> {
  const body = await readJsonObject(request)
  if (body === null) return errorResponse(400, INVALID_BODY_MESSAGE)

  let result: ApiResponse
  try {
    result = await callApi('/auth/register', {
      method: 'POST',
      json: pick(body, ['name', 'email', 'password']),
    })
  } catch {
    return errorResponse(502, API_UNAVAILABLE_MESSAGE)
  }

  const { status, body: apiBody } = result
  if (status === 201 && isUser(apiBody)) {
    return Response.json(toUser(apiBody), { status: 201 })
  }
  if ((status === 400 || status === 409) && isErrorBody(apiBody)) {
    return Response.json(apiBody, { status })
  }
  return errorResponse(502, API_UNAVAILABLE_MESSAGE)
}

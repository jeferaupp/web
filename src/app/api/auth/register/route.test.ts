import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_UNAVAILABLE_MESSAGE, INVALID_BODY_MESSAGE, UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import { POST } from './route'

const PASSWORD = 'segredo123'
const REQUEST_URL = 'http://localhost/api/auth/register'

// Sem contentType (null) o corpo vai como Uint8Array: string ganharia text/plain do Request do Node.
function registerRequest(payload: unknown, contentType: string | null = 'application/json'): Request {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload)
  if (contentType === null) {
    return new Request(REQUEST_URL, { method: 'POST', body: new TextEncoder().encode(text) })
  }
  return new Request(REQUEST_URL, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: text,
  })
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

function stubApi(response: Response | Error) {
  const fetchMock = vi.fn()
  if (response instanceof Error) {
    fetchMock.mockRejectedValue(response)
  } else {
    fetchMock.mockResolvedValue(response)
  }
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('POST /api/auth/register', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('201 com User e sem Set-Cookie', async () => {
    stubApi(jsonResponse({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com', passwordHash: 'hash' }, 201))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' })
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/json-patch+json', ''])(
    '415 para Content-Type %j sem chamar a api',
    async (tipo) => {
      const fetchMock = stubApi(jsonResponse({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }, 201))

      const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }, tipo))

      expect(response.status).toBe(415)
      expect(await response.json()).toEqual({
        statusCode: 415,
        message: UNSUPPORTED_MEDIA_TYPE_MESSAGE,
        error: 'Unsupported Media Type',
      })
      expect(fetchMock).not.toHaveBeenCalled()
      expect(response.headers.getSetCookie()).toEqual([])
    },
  )

  it('415 sem Content-Type sem chamar a api', async () => {
    const fetchMock = stubApi(jsonResponse({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }, 201))

    const request = registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }, null)
    expect(request.headers.get('content-type')).toBeNull()
    const response = await POST(request)

    expect(response.status).toBe(415)
    expect(await response.json()).toEqual({
      statusCode: 415,
      message: UNSUPPORTED_MEDIA_TYPE_MESSAGE,
      error: 'Unsupported Media Type',
    })
    expect(fetchMock).not.toHaveBeenCalled()
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it.each(['application/json; charset=utf-8', 'Application/JSON'])('aceita Content-Type %j e devolve 201', async (tipo) => {
    const fetchMock = stubApi(jsonResponse({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }, 201))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }, tipo))

    expect(response.status).toBe(201)
    expect(await response.json()).toEqual({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('repassa 400 com o mesmo corpo', async () => {
    const apiBody = { statusCode: 400, message: ['password must be longer than or equal to 8 characters'], error: 'Bad Request' }
    stubApi(jsonResponse(apiBody, 400))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: 'curta' }))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual(apiBody)
  })

  it('repassa 409 com o mesmo corpo', async () => {
    const apiBody = { statusCode: 409, message: 'Este e-mail já está cadastrado.', error: 'Conflict' }
    stubApi(jsonResponse(apiBody, 409))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }))

    expect(response.status).toBe(409)
    expect(await response.json()).toEqual(apiBody)
  })

  it('repassa só name, email e password', async () => {
    const fetchMock = stubApi(jsonResponse({ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }, 201))

    await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD, role: 'admin' }))

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(Object.keys(JSON.parse(init.body as string)).sort()).toEqual(['email', 'name', 'password'])
  })

  it('JSON inválido devolve 400 sem chamar a api', async () => {
    const fetchMock = stubApi(jsonResponse({}, 201))

    const response = await POST(registerRequest('nao-json'))
    const body = await response.json()

    expect(response.status).toBe(400)
    expect(body).toEqual({ statusCode: 400, message: INVALID_BODY_MESSAGE, error: 'Bad Request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('array devolve 400 sem chamar a api', async () => {
    const fetchMock = stubApi(jsonResponse({}, 201))

    const response = await POST(registerRequest([{ name: 'Ana' }]))
    const body = await response.json()

    expect(response.status).toBe(400)
    expect(body.statusCode).toBe(400)
    expect(body.message).toBe(INVALID_BODY_MESSAGE)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('api inalcançável devolve 502', async () => {
    stubApi(new TypeError('fetch failed'))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }))
    const text = await response.text()

    expect(response.status).toBe(502)
    expect(JSON.parse(text).message).toBe(API_UNAVAILABLE_MESSAGE)
    expect(text).not.toContain(PASSWORD)
  })

  it('status inesperado da api devolve 502', async () => {
    stubApi(jsonResponse({ statusCode: 500, message: 'Internal server error' }, 500))

    const response = await POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }))

    expect(response.status).toBe(502)
    expect((await response.json()).message).toBe(API_UNAVAILABLE_MESSAGE)
  })
})

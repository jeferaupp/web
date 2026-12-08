import { afterEach, describe, expect, it, vi } from 'vitest'
import { API_UNAVAILABLE_MESSAGE, INVALID_BODY_MESSAGE, UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import { POST } from './route'

const PASSWORD = 'segredo123'
const REQUEST_URL = 'http://localhost/api/auth/login'
const USER = { id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }

// Sem headers (null) o corpo vai como Uint8Array: string ganharia text/plain do Request do Node.
function loginRequest(payload: unknown, headers: Record<string, string> | null = { 'Content-Type': 'application/json' }): Request {
  const text = typeof payload === 'string' ? payload : JSON.stringify(payload)
  if (headers === null) {
    return new Request(REQUEST_URL, { method: 'POST', body: new TextEncoder().encode(text) })
  }
  return new Request(REQUEST_URL, { method: 'POST', headers, body: text })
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

describe('POST /api/auth/login', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('200 com user, sem accessToken no corpo e com cookie session', async () => {
    stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

    const response = await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }))
    const text = await response.text()
    const cookies = response.headers.getSetCookie()

    expect(response.status).toBe(200)
    expect(JSON.parse(text)).toEqual({ user: USER })
    expect(text).not.toContain('accessToken')
    expect(text).not.toContain('tok.abc.def')
    expect(cookies).toHaveLength(1)
    expect(cookies[0].startsWith('session=tok.abc.def')).toBe(true)
    expect(cookies[0]).toContain('HttpOnly')
    expect(cookies[0]).toContain('Path=/')
    expect(cookies[0]).toContain('SameSite=Lax')
    expect(cookies[0]).toContain('Secure')
  })

  it('mantém Secure com X-Forwarded-Proto: http', async () => {
    stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

    const response = await POST(
      loginRequest({ email: 'ana@ex.com', password: PASSWORD }, { 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'http' }),
    )
    const cookies = response.headers.getSetCookie()

    expect(response.status).toBe(200)
    expect(cookies).toHaveLength(1)
    expect(cookies[0].startsWith('session=tok.abc.def')).toBe(true)
    expect(cookies[0]).toContain('Secure')
    expect(cookies[0]).toContain('HttpOnly')
    expect(cookies[0]).toContain('Path=/')
    expect(cookies[0]).toContain('SameSite=Lax')
  })

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/json-patch+json', ''])(
    '415 para Content-Type %j sem chamar a api',
    async (tipo) => {
      const fetchMock = stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

      const response = await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }, { 'Content-Type': tipo }))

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
    const fetchMock = stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

    const request = loginRequest({ email: 'ana@ex.com', password: PASSWORD }, null)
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

  it.each(['application/json; charset=utf-8', 'Application/JSON'])('aceita Content-Type %j e devolve 200', async (tipo) => {
    stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

    const response = await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }, { 'Content-Type': tipo }))

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ user: USER })
    expect(response.headers.getSetCookie()[0].startsWith('session=tok.abc.def')).toBe(true)
  })

  it('repassa 401 sem cookie', async () => {
    const apiBody = { statusCode: 401, message: 'E-mail ou senha inválidos.', error: 'Unauthorized' }
    stubApi(jsonResponse(apiBody, 401))

    const response = await POST(loginRequest({ email: 'ana@ex.com', password: 'errada' }))

    expect(response.status).toBe(401)
    expect(await response.json()).toEqual(apiBody)
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it('repassa 400 sem cookie', async () => {
    const apiBody = { statusCode: 400, message: ['email must be an email'], error: 'Bad Request' }
    stubApi(jsonResponse(apiBody, 400))

    const response = await POST(loginRequest({ email: 'nao-e-email', password: PASSWORD }))

    expect(response.status).toBe(400)
    expect(await response.json()).toEqual(apiBody)
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it('repassa só email e password', async () => {
    const fetchMock = stubApi(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200))

    await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD, name: 'Ana' }))

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect(Object.keys(JSON.parse(init.body as string)).sort()).toEqual(['email', 'password'])
  })

  it('JSON inválido devolve 400 sem chamar a api', async () => {
    const fetchMock = stubApi(jsonResponse({}, 200))

    const response = await POST(loginRequest('nao-json'))
    const body = await response.json()

    expect(response.status).toBe(400)
    expect(body).toEqual({ statusCode: 400, message: INVALID_BODY_MESSAGE, error: 'Bad Request' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('api inalcançável devolve 502 sem cookie', async () => {
    stubApi(new TypeError('fetch failed'))

    const response = await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }))
    const text = await response.text()

    expect(response.status).toBe(502)
    expect(JSON.parse(text).message).toBe(API_UNAVAILABLE_MESSAGE)
    expect(text).not.toContain(PASSWORD)
    expect(response.headers.getSetCookie()).toEqual([])
  })

  it('200 sem accessToken devolve 502 sem cookie', async () => {
    stubApi(jsonResponse({ user: USER }, 200))

    const response = await POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }))

    expect(response.status).toBe(502)
    expect((await response.json()).message).toBe(API_UNAVAILABLE_MESSAGE)
    expect(response.headers.getSetCookie()).toEqual([])
  })
})

import { afterEach, describe, expect, it, vi } from 'vitest'
import { UNSUPPORTED_MEDIA_TYPE_MESSAGE } from '../../../../lib/messages'
import * as logoutRoute from './route'
import { POST } from './route'
import { POST as loginPOST } from '../login/route'

const REQUEST_URL = 'http://localhost/api/auth/logout'
const EXPIRED_COOKIE = 'session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'
const USER = { id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }

type LogoutOptions = { contentType?: string | null; cookie?: string; body?: string }

// Sem Content-Type (null) o corpo vai como Uint8Array: string ganharia text/plain do Request do Node.
function logoutRequest({ contentType = 'application/json', cookie, body = '' }: LogoutOptions = {}): Request {
  const headers: Record<string, string> = {}
  if (contentType !== null) headers['Content-Type'] = contentType
  if (cookie !== undefined) headers.Cookie = cookie
  if (contentType === null) {
    return new Request(REQUEST_URL, { method: 'POST', headers, body: new TextEncoder().encode(body) })
  }
  return new Request(REQUEST_URL, { method: 'POST', headers, body: body === '' ? undefined : body })
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

// Simula a api fora do ar: se a rota de logout chamasse fetch, o teste acusaria a chamada.
function stubRejectingFetch() {
  const fetchMock = vi.fn().mockRejectedValue(new TypeError('fetch failed'))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// Atributos do Set-Cookie em minúsculas: { path: '/', httponly: '', secure: '', samesite: 'lax' }.
function cookieAttributes(setCookie: string): Record<string, string> {
  const [, ...attributes] = setCookie.split(';').map((part) => part.trim())
  const result: Record<string, string> = {}
  for (const attribute of attributes) {
    const index = attribute.indexOf('=')
    if (index === -1) {
      result[attribute.toLowerCase()] = ''
    } else {
      result[attribute.slice(0, index).toLowerCase()] = attribute.slice(index + 1).toLowerCase()
    }
  }
  return result
}

function securityAttributes(setCookie: string) {
  const attributes = cookieAttributes(setCookie)
  return { path: attributes.path, httponly: attributes.httponly, samesite: attributes.samesite, secure: attributes.secure }
}

describe('POST /api/auth/logout', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it.each([
    ['com cookie session válido', 'session=tok.abc.def'],
    ['sem cookie', undefined],
    ['com cookie session inválido', 'session=invalid-token'],
  ])('204 e expira o cookie %s', async (_descricao, cookie) => {
    const fetchMock = stubRejectingFetch()

    const response = await POST(logoutRequest({ cookie }))

    expect(response.status).toBe(204)
    expect(await response.text()).toBe('')
    expect(response.headers.getSetCookie()).toEqual([EXPIRED_COOKIE])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('204 com corpo vazio', async () => {
    const fetchMock = stubRejectingFetch()

    const response = await POST(logoutRequest({ cookie: 'session=tok.abc.def' }))

    expect(response.status).toBe(204)
    expect(response.headers.getSetCookie()).toEqual([EXPIRED_COOKIE])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('204 com corpo {}', async () => {
    const fetchMock = stubRejectingFetch()

    const response = await POST(logoutRequest({ cookie: 'session=tok.abc.def', body: '{}' }))

    expect(response.status).toBe(204)
    expect(response.headers.getSetCookie()).toEqual([EXPIRED_COOKIE])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each(['application/json; charset=utf-8', 'Application/JSON'])('aceita Content-Type %j e devolve 204', async (tipo) => {
    stubRejectingFetch()

    const response = await POST(logoutRequest({ contentType: tipo, cookie: 'session=tok.abc.def', body: '{}' }))

    expect(response.status).toBe(204)
    expect(response.headers.getSetCookie()).toEqual([EXPIRED_COOKIE])
  })

  it('Set-Cookie expira session com valor vazio e Max-Age=0', async () => {
    stubRejectingFetch()

    const response = await POST(logoutRequest({ cookie: 'session=tok.abc.def' }))
    const cookies = response.headers.getSetCookie()

    expect(cookies).toHaveLength(1)
    expect(cookies[0].startsWith('session=;')).toBe(true)
    expect(cookies[0]).toContain('Max-Age=0')
  })

  it('resposta sem accessToken nem dados do usuário', async () => {
    stubRejectingFetch()

    const response = await POST(logoutRequest({ cookie: 'session=tok.abc.def' }))
    const text = await response.text()

    expect(text).toBe('')
    expect(text).not.toContain('accessToken')
    expect(text).not.toContain('tok.abc.def')
  })

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', ''])(
    '415 para Content-Type %j sem Set-Cookie',
    async (tipo) => {
      const fetchMock = stubRejectingFetch()

      const response = await POST(logoutRequest({ contentType: tipo, cookie: 'session=tok.abc.def', body: '{}' }))

      expect(response.status).toBe(415)
      expect(await response.json()).toEqual({
        statusCode: 415,
        message: UNSUPPORTED_MEDIA_TYPE_MESSAGE,
        error: 'Unsupported Media Type',
      })
      expect(response.headers.getSetCookie()).toEqual([])
      expect(fetchMock).not.toHaveBeenCalled()
    },
  )

  it('415 sem Content-Type sem Set-Cookie', async () => {
    const fetchMock = stubRejectingFetch()

    const request = logoutRequest({ contentType: null, cookie: 'session=tok.abc.def', body: '{}' })
    expect(request.headers.get('content-type')).toBeNull()
    const response = await POST(request)

    expect(response.status).toBe(415)
    expect(await response.json()).toEqual({
      statusCode: 415,
      message: UNSUPPORTED_MEDIA_TYPE_MESSAGE,
      error: 'Unsupported Media Type',
    })
    expect(response.headers.getSetCookie()).toEqual([])
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('módulo da rota não exporta GET', () => {
    expect('GET' in logoutRoute).toBe(false)
    expect(Object.keys(logoutRoute)).toEqual(['POST'])
  })

  it('Set-Cookie do logout tem Path, HttpOnly, SameSite e Secure iguais aos do login', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ accessToken: 'tok.abc.def', user: USER }, 200)))
    const loginResponse = await loginPOST(
      new Request('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ana@ex.com', password: 'segredo123' }),
      }),
    )
    const logoutResponse = await POST(logoutRequest({ cookie: 'session=tok.abc.def' }))

    const [loginCookie] = loginResponse.headers.getSetCookie()
    const [logoutCookie] = logoutResponse.headers.getSetCookie()

    expect(loginResponse.status).toBe(200)
    expect(securityAttributes(loginCookie).path).toBe('/')
    expect(securityAttributes(logoutCookie)).toEqual(securityAttributes(loginCookie))
  })
})

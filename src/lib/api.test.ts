import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiBaseUrl, callApi } from './api'

function okFetch() {
  return vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse({}, 200))
}

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('callApi', () => {
  beforeEach(() => {
    delete process.env.API_INTERNAL_URL
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('usa http://api:3000 quando API_INTERNAL_URL não está definida', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    await callApi('/auth/me', { method: 'GET' })

    expect(fetchMock.mock.calls[0][0]).toBe('http://api:3000/auth/me')
  })

  it('usa a API local em desenvolvimento sem API_INTERNAL_URL', () => {
    vi.stubEnv('NODE_ENV', 'development')

    expect(apiBaseUrl()).toBe('http://127.0.0.1:3000')
  })

  it('prioriza API_INTERNAL_URL em desenvolvimento e lê a variável a cada chamada', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('NODE_ENV', 'development')

    vi.stubEnv('API_INTERNAL_URL', 'http://primeira:3001/')
    await callApi('/auth/me', { method: 'GET' })
    vi.stubEnv('API_INTERNAL_URL', 'http://segunda:3002')
    await callApi('/auth/me', { method: 'GET' })

    expect(fetchMock.mock.calls[0][0]).toBe('http://primeira:3001/auth/me')
    expect(fetchMock.mock.calls[1][0]).toBe('http://segunda:3002/auth/me')
    expect(apiBaseUrl()).toBe('http://segunda:3002')
  })

  it('envia Authorization Bearer quando há token', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    await callApi('/auth/me', { method: 'GET', token: 'tok.abc.def' })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer tok.abc.def')
  })

  it('devolve body null para resposta que não é JSON', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>erro</html>', { status: 500 })))

    const result = await callApi('/auth/login', { method: 'POST', json: { email: 'a@b.co', password: 'x' } })

    expect(result).toEqual({ status: 500, body: null })
  })

  it('envia X-Forwarded-For com o clientIp', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    await callApi('/auth/login', { method: 'POST', json: {}, clientIp: '10.1.1.1' })

    const init = fetchMock.mock.calls[0][1] as RequestInit
    expect((init.headers as Record<string, string>)['X-Forwarded-For']).toBe('10.1.1.1')
  })

  it('sem clientIp não envia cabeçalho de IP', async () => {
    const fetchMock = okFetch()
    vi.stubGlobal('fetch', fetchMock)

    await callApi('/auth/login', { method: 'POST', json: {} })
    await callApi('/auth/login', { method: 'POST', json: {}, clientIp: '' })

    for (const call of fetchMock.mock.calls) {
      const names = Object.keys(call[1]?.headers as Record<string, string>).map((name) => name.toLowerCase())
      expect(names).not.toContain('x-forwarded-for')
      expect(names).not.toContain('x-real-ip')
      expect(names).not.toContain('forwarded')
    }
  })
})

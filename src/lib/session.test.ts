import { afterEach, describe, expect, it, vi } from 'vitest'
import { getSessionUser } from './session'

const USER = { id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }

function jsonResponse(body: unknown, status: number): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

describe('getSessionUser', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('sem cookie devolve null sem chamar a api', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    expect(await getSessionUser(undefined)).toBeNull()
    expect(await getSessionUser('')).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('auth/me com 401 devolve null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ statusCode: 401, message: 'Unauthorized', error: 'Unauthorized' }, 401)))

    expect(await getSessionUser('tok.abc.def')).toBeNull()
  })

  it('fetch que lança erro devolve null', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed')))

    expect(await getSessionUser('tok.abc.def')).toBeNull()
  })

  it('auth/me com 200 devolve o User', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => jsonResponse({ ...USER, passwordHash: 'hash' }, 200))
    vi.stubGlobal('fetch', fetchMock)

    expect(await getSessionUser('tok.abc.def')).toEqual(USER)

    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url).endsWith('/auth/me')).toBe(true)
    expect((init as RequestInit).headers).toMatchObject({ Authorization: 'Bearer tok.abc.def' })
  })

  it('auth/me com 200 fora do formato devolve null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ name: 'Ana' }, 200)))

    expect(await getSessionUser('tok.abc.def')).toBeNull()
  })
})

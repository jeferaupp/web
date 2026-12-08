import { afterEach, describe, expect, it, vi } from 'vitest'
import { GET } from './route'

describe('GET /health', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('responde 200 com ok sem chamar a api', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    const response = GET()

    expect(response.status).toBe(200)
    expect(await response.text()).toBe('ok')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

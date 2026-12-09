import { createRequire } from 'node:module'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { CLIENT_IP_ACTIVE_KEY, CLIENT_IP_HEADER, clientIpFrom } from './client-ip'

const require = createRequire(import.meta.url)
// O require abaixo grava o registro no worker, por isso beforeEach e afterEach o removem.
const preload = require('../server/client-ip.cjs') as { ACTIVE_KEY: symbol; CLIENT_IP_HEADER: string }

function requestWith(headers: Record<string, string>): Request {
  return new Request('http://localhost/api/auth/login', { method: 'POST', headers })
}

function activatePreload() {
  ;(globalThis as Record<symbol, unknown>)[CLIENT_IP_ACTIVE_KEY] = true
}

function deactivatePreload() {
  delete (globalThis as Record<symbol, unknown>)[CLIENT_IP_ACTIVE_KEY]
}

describe('clientIpFrom', () => {
  beforeEach(() => {
    deactivatePreload()
  })

  afterEach(() => {
    deactivatePreload()
  })

  it('devolve o valor do cabeçalho interno sem espaços', () => {
    activatePreload()

    expect(clientIpFrom(requestWith({ 'x-web-client-ip': '  10.1.1.1 ' }))).toBe('10.1.1.1')
  })

  it('devolve null sem o cabeçalho ou com valor vazio', () => {
    activatePreload()

    expect(clientIpFrom(requestWith({}))).toBeNull()
    expect(clientIpFrom(requestWith({ 'x-web-client-ip': '   ' }))).toBeNull()
  })

  it('ignora cabeçalhos de IP enviados pelo cliente', () => {
    activatePreload()
    const request = requestWith({
      'X-Forwarded-For': '1.1.1.1',
      'X-Real-IP': '2.2.2.2',
      Forwarded: 'for=3.3.3.3',
    })

    expect(clientIpFrom(request)).toBeNull()
  })

  it('sem o registro do preload devolve null mesmo com x-web-client-ip preenchido', () => {
    expect(clientIpFrom(requestWith({ 'x-web-client-ip': '10.1.1.1' }))).toBeNull()
  })

  it('usa o mesmo nome de cabeçalho do preload', () => {
    expect(CLIENT_IP_HEADER).toBe(preload.CLIENT_IP_HEADER)
  })

  it('usa a mesma chave de registro do preload', () => {
    expect(CLIENT_IP_ACTIVE_KEY).toBe(preload.ACTIVE_KEY)
  })
})

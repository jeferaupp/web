import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { CLIENT_IP_HEADER, clientIpFrom } from './client-ip'

const require = createRequire(import.meta.url)
const preload = require('../server/client-ip.cjs') as { CLIENT_IP_HEADER: string }

function requestWith(headers: Record<string, string>): Request {
  return new Request('http://localhost/api/auth/login', { method: 'POST', headers })
}

describe('clientIpFrom', () => {
  it('devolve o valor do cabeçalho interno sem espaços', () => {
    expect(clientIpFrom(requestWith({ 'x-web-client-ip': '  10.1.1.1 ' }))).toBe('10.1.1.1')
  })

  it('devolve null sem o cabeçalho ou com valor vazio', () => {
    expect(clientIpFrom(requestWith({}))).toBeNull()
    expect(clientIpFrom(requestWith({ 'x-web-client-ip': '   ' }))).toBeNull()
  })

  it('ignora cabeçalhos de IP enviados pelo cliente', () => {
    const request = requestWith({
      'X-Forwarded-For': '1.1.1.1',
      'X-Real-IP': '2.2.2.2',
      Forwarded: 'for=3.3.3.3',
    })

    expect(clientIpFrom(request)).toBeNull()
  })

  it('usa o mesmo nome de cabeçalho do preload', () => {
    expect(CLIENT_IP_HEADER).toBe(preload.CLIENT_IP_HEADER)
  })
})

import { createRequire } from 'node:module'
import { createServer, request, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const preload = require('./client-ip.cjs') as {
  ACTIVE_KEY: symbol
  CLIENT_IP_HEADER: string
  applyClientIp: (req: unknown) => void
}
const { CLIENT_IP_HEADER, applyClientIp } = preload

// Valores de rawHeaders cujo nome, em minúsculas, é o cabeçalho interno.
function clientIpPairs(rawHeaders: string[]): string[] {
  const values: string[] = []
  for (let i = 0; i < rawHeaders.length; i += 2) {
    if (rawHeaders[i].toLowerCase() === CLIENT_IP_HEADER) values.push(rawHeaders[i + 1])
  }
  return values
}

function forgedRequest(remoteAddress: string | null, withSocket = true) {
  return {
    ...(withSocket ? { socket: remoteAddress === null ? {} : { remoteAddress } } : {}),
    headers: {
      'x-web-client-ip': '6.6.6.6',
      'x-forwarded-for': '1.1.1.1',
      'x-real-ip': '2.2.2.2',
      forwarded: 'for=3.3.3.3',
    } as Record<string, string>,
    rawHeaders: [
      'X-Web-Client-IP', '6.6.6.6',
      'x-web-client-ip', '7.7.7.7',
      'X-Forwarded-For', '1.1.1.1',
      'X-Real-IP', '2.2.2.2',
      'Forwarded', 'for=3.3.3.3',
    ],
  }
}

describe('client-ip preload', () => {
  it('grava o registro de preload ativo em globalThis', () => {
    expect(preload.ACTIVE_KEY).toBe(Symbol.for('web.clientIp.active'))
    expect((globalThis as Record<symbol, unknown>)[preload.ACTIVE_KEY]).toBe(true)
  })

  it('grava o remoteAddress em headers e rawHeaders e descarta cabeçalhos forjados', () => {
    const req = forgedRequest('::ffff:172.18.0.1')

    applyClientIp(req)

    expect(req.headers['x-web-client-ip']).toBe('::ffff:172.18.0.1')
    expect(Object.keys(req.headers).filter((key) => key !== 'x-web-client-ip' && key.toLowerCase() === 'x-web-client-ip')).toEqual([])
    expect(clientIpPairs(req.rawHeaders)).toEqual(['::ffff:172.18.0.1'])
    expect(req.rawHeaders).not.toContain('6.6.6.6')
    expect(req.rawHeaders).not.toContain('7.7.7.7')
    expect(req.rawHeaders).toContain('X-Forwarded-For')
    expect(req.rawHeaders).toContain('X-Real-IP')
    expect(req.rawHeaders).toContain('Forwarded')
  })

  it('atualiza headersDistinct quando existe', () => {
    const req = {
      ...forgedRequest('::ffff:172.18.0.1'),
      headersDistinct: { 'x-web-client-ip': ['6.6.6.6', '7.7.7.7'] } as Record<string, string[]>,
    }

    applyClientIp(req)

    expect(req.headersDistinct['x-web-client-ip']).toEqual(['::ffff:172.18.0.1'])
  })

  it('chave X-Web-Client-IP forjada em headers é removida', () => {
    const headers: Record<string, string> = { 'X-Web-Client-IP': '6.6.6.6' }
    const req = { headers, rawHeaders: [] as string[], socket: { remoteAddress: '10.0.0.5' } }

    applyClientIp(req)

    expect(Object.keys(headers)).toEqual(['x-web-client-ip'])
    expect(headers['x-web-client-ip']).toBe('10.0.0.5')
  })

  it('endereços diferentes geram valores diferentes', () => {
    const first = forgedRequest('10.0.0.1')
    const second = forgedRequest('10.0.0.2')

    applyClientIp(first)
    applyClientIp(second)

    expect(first.headers['x-web-client-ip']).toBe('10.0.0.1')
    expect(second.headers['x-web-client-ip']).toBe('10.0.0.2')
    expect(first.headers['x-web-client-ip']).not.toBe(second.headers['x-web-client-ip'])
  })

  it('sem remoteAddress remove o cabeçalho forjado e não grava nenhum', () => {
    const withEmptySocket = {
      ...forgedRequest(null),
      headersDistinct: { 'x-web-client-ip': ['6.6.6.6'] } as Record<string, string[]>,
    }
    const withoutSocket = {
      ...forgedRequest(null, false),
      headersDistinct: { 'x-web-client-ip': ['6.6.6.6'] } as Record<string, string[]>,
    }

    for (const req of [withEmptySocket, withoutSocket]) {
      applyClientIp(req)

      expect(req.headers).not.toHaveProperty('x-web-client-ip')
      expect(req.headersDistinct).not.toHaveProperty('x-web-client-ip')
      expect(clientIpPairs(req.rawHeaders)).toEqual([])
    }
  })

  describe('servidor http real', () => {
    let server: Server
    let port = 0

    type Probe = {
      headers: string | string[] | undefined
      headersDistinct: string[] | undefined
      remoteAddress: string | undefined
      rawValues: string[]
    }

    function handle(req: IncomingMessage, res: ServerResponse) {
      try {
        const probe: Probe = {
          headers: req.headers['x-web-client-ip'],
          headersDistinct: req.headersDistinct['x-web-client-ip'],
          remoteAddress: req.socket.remoteAddress,
          rawValues: clientIpPairs(req.rawHeaders),
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(probe))
      } catch (error) {
        res.writeHead(500, { 'Content-Type': 'text/plain' })
        res.end(error instanceof Error ? error.message : String(error))
      }
    }

    function get(headers: Record<string, string | string[]>): Promise<{ status: number | undefined; probe: Probe }> {
      return new Promise((resolve, reject) => {
        const req = request({ host: '127.0.0.1', port, path: '/', method: 'GET', headers }, (res) => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', (chunk: string) => {
            text += chunk
          })
          res.on('end', () => {
            resolve({ status: res.statusCode, probe: JSON.parse(text) as Probe })
          })
        })
        req.on('error', reject)
        req.end()
      })
    }

    beforeAll(async () => {
      server = createServer(handle)
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
      port = (server.address() as AddressInfo).port
    })

    afterAll(async () => {
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
    })

    function expectSocketValue(status: number | undefined, probe: Probe) {
      expect(status).toBe(200)
      expect(probe.headers).toBe(probe.remoteAddress)
      expect(probe.headers).toBe('127.0.0.1')
      expect(probe.headersDistinct).toEqual(['127.0.0.1'])
      expect(probe.rawValues).toEqual(['127.0.0.1'])
    }

    it('recebe o IP do socket mesmo com cabeçalhos forjados', async () => {
      const { status, probe } = await get({
        'X-Forwarded-For': '9.9.9.9',
        'X-Real-IP': '9.9.9.8',
        Forwarded: 'for=9.9.9.7',
        'X-Web-Client-IP': '6.6.6.6',
      })

      expectSocketValue(status, probe)
    })

    it('grava o IP sem cabeçalho interno na requisição', async () => {
      const { status, probe } = await get({})

      expectSocketValue(status, probe)
    })

    it('descarta duas cópias forjadas do cabeçalho interno', async () => {
      const { status, probe } = await get({ 'X-Web-Client-IP': ['6.6.6.6', '7.7.7.7'] })

      expectSocketValue(status, probe)
    })
  })
})

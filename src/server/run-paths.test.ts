import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Raiz do repositório, independente do diretório atual do processo.
const ROOT = fileURLToPath(new URL('../../', import.meta.url))

function readRoot(name: string): string {
  return readFileSync(`${ROOT}${name}`, 'utf8')
}

describe('caminhos de execução carregam o preload', () => {
  it('o CMD do Dockerfile usa o preload na forma exec', () => {
    const cmdLine = readRoot('Dockerfile')
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.startsWith('CMD'))
      .at(-1)

    expect(cmdLine).toBeDefined()
    expect(JSON.parse((cmdLine as string).slice('CMD'.length).trim())).toEqual([
      'node',
      '--require',
      './client-ip.cjs',
      'server.js',
    ])
  })

  it('o script start carrega o preload antes do server.js', () => {
    const start = (JSON.parse(readRoot('package.json')) as { scripts: { start: string } }).scripts.start
    const preloadAt = start.indexOf('--require ./src/server/client-ip.cjs')
    const serverAt = start.indexOf('.next/standalone/server.js')

    expect(preloadAt).toBeGreaterThanOrEqual(0)
    expect(serverAt).toBeGreaterThanOrEqual(0)
    expect(preloadAt).toBeLessThan(serverAt)
  })
})

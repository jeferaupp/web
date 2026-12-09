// Prova que o servidor compilado (npm start) entrega à api o IP do socket gravado pelo preload client-ip.cjs.
// Exige `npm run build` antes. Sobe uma api falsa, inicia npm start apontando para ela, envia um login com
// cabeçalhos de IP forjados e confere o X-Forwarded-For que a api falsa recebeu.
import { spawn } from 'node:child_process'
import { createServer } from 'node:http'

const WEB_PORT = 3095
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`
const ACCEPTED_IPS = ['127.0.0.1', '::ffff:127.0.0.1']
const GLOBAL_TIMEOUT_MS = 60_000

function fail(message) {
  console.error(`client-ip smoke: ${message}`)
  process.exitCode = 1
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

// Consulta /health a cada 500 ms, por até 30 s, até receber 200.
async function waitForHealth() {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${WEB_URL}/health`)
      await response.text()
      if (response.status === 200) return true
    } catch {
      // o servidor ainda não aceita conexões
    }
    await sleep(500)
  }
  return false
}

async function main() {
  const seen = { received: false, forwardedFor: undefined }
  const api = createServer((req, res) => {
    seen.received = true
    seen.forwardedFor = req.headers['x-forwarded-for']
    res.writeHead(401, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ statusCode: 401, message: 'Credenciais inválidas.', error: 'Unauthorized' }))
  })
  await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve))
  const apiPort = api.address().port

  // npm start (e não node direto) para que tirar o --require do script faça a prova falhar.
  const child = spawn('npm', ['start'], {
    detached: true,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: String(WEB_PORT),
      HOSTNAME: '127.0.0.1',
      API_INTERNAL_URL: `http://127.0.0.1:${apiPort}`,
    },
  })

  const stop = () => {
    try {
      process.kill(-child.pid, 'SIGTERM')
    } catch {
      // o grupo já terminou
    }
    api.close()
    api.closeAllConnections()
  }

  const timer = setTimeout(() => {
    console.error('client-ip smoke: tempo esgotado após 60 s')
    stop()
    process.exit(1)
  }, GLOBAL_TIMEOUT_MS)

  let passed = false
  try {
    if (!(await waitForHealth())) return fail('/health não respondeu 200 em 30 s')

    const response = await fetch(`${WEB_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '6.6.6.6',
        'X-Web-Client-IP': '7.7.7.7',
      },
      body: JSON.stringify({ email: 'ana@ex.com', password: 'Senha-Forte-123' }),
    })
    await response.text()

    if (response.status !== 401) return fail(`o web respondeu ${response.status}, esperado 401 vindo da api falsa`)
    if (!seen.received) return fail('a api falsa não recebeu a requisição')
    if (!ACCEPTED_IPS.includes(seen.forwardedFor)) {
      return fail(`a api recebeu X-Forwarded-For ${JSON.stringify(seen.forwardedFor)}, esperado 127.0.0.1 ou ::ffff:127.0.0.1`)
    }
    passed = true
  } finally {
    clearTimeout(timer)
    stop()
  }

  if (passed) console.log('client-ip smoke ok')
}

main().catch((error) => {
  fail(error instanceof Error ? error.message : String(error))
})

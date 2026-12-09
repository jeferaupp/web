'use strict'

// Preload carregado com `node --require` antes do server.js do Next (CMD do Dockerfile e script start).
// Grava o IP do par TCP em `x-web-client-ip` e apaga qualquer valor desse cabeçalho vindo do cliente,
// deixando coerentes as três visões do req: headers, headersDistinct e rawHeaders.
// Ao ser carregado, grava em globalThis o registro de que está ativo: a rota do web só confia em
// `x-web-client-ip` quando esse registro existe.

const http = require('node:http')

const CLIENT_IP_HEADER = 'x-web-client-ip'
const INSTALLED = Symbol.for('web.clientIp.installed')
const ACTIVE_KEY = Symbol.for('web.clientIp.active')

function isObject(value) {
  return typeof value === 'object' && value !== null
}

function removeHeaderKeys(target) {
  for (const key of Object.keys(target)) {
    if (key.toLowerCase() === CLIENT_IP_HEADER) delete target[key]
  }
}

// Ordem obrigatória: headersDistinct é montado sob demanda a partir de rawHeaders, com a contagem
// original. Por isso as duas visões são lidas antes de qualquer mudança em rawHeaders.
function applyClientIp(req) {
  const headers = req.headers
  const headersDistinct = req.headersDistinct
  const rawHeaders = req.rawHeaders

  if (Array.isArray(rawHeaders)) {
    const kept = []
    for (let i = 0; i < rawHeaders.length; i += 2) {
      if (String(rawHeaders[i]).toLowerCase() !== CLIENT_IP_HEADER) kept.push(rawHeaders[i], rawHeaders[i + 1])
    }
    rawHeaders.length = 0
    for (const item of kept) rawHeaders.push(item)
  }

  if (isObject(headers)) removeHeaderKeys(headers)
  if (isObject(headersDistinct)) removeHeaderKeys(headersDistinct)

  const remoteAddress = req.socket && req.socket.remoteAddress
  if (typeof remoteAddress !== 'string' || remoteAddress === '') return

  if (isObject(headers)) headers[CLIENT_IP_HEADER] = remoteAddress
  if (isObject(headersDistinct)) headersDistinct[CLIENT_IP_HEADER] = [remoteAddress]
  if (Array.isArray(rawHeaders)) rawHeaders.push(CLIENT_IP_HEADER, remoteAddress)
}

// Instalação única: envolve o emit do servidor para aplicar a regra antes de qualquer handler do Next.
if (!http.Server.prototype[INSTALLED]) {
  const originalEmit = http.Server.prototype.emit
  http.Server.prototype.emit = function emit(event, ...args) {
    if (event === 'request' || event === 'checkContinue' || event === 'checkExpectation') {
      applyClientIp(args[0])
    }
    return originalEmit.call(this, event, ...args)
  }
  http.Server.prototype[INSTALLED] = true
}

globalThis[ACTIVE_KEY] = true

module.exports = { ACTIVE_KEY, CLIENT_IP_HEADER, applyClientIp }

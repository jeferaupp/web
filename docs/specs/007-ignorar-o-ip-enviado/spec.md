STATUS: READY
AREAS: src/server/client-ip.cjs,src/server/client-ip.test.ts,src/lib/client-ip.ts,src/lib/client-ip.test.ts,src/app/api/auth/login/route.test.ts,src/app/api/auth/register/route.test.ts,src/server/run-paths.test.ts,README.md

# Ignorar o IP do cliente sem o preload

> Issue #15: Ignorar o IP enviado pelo cliente quando o preload nao estiver carregado

## Resumo
- O preload `client-ip.cjs` passa a registrar no processo (flag em `globalThis` com chave `Symbol.for`) que está ativo.
- `clientIpFrom` só lê `x-web-client-ip` quando esse registro existe; sem ele devolve `null` e login/cadastro não enviam `X-Forwarded-For` à `api`.
- Um teste novo falha se o `--require` do preload sair do `CMD` do Dockerfile ou do script `start`.
- Testes existentes passam a controlar o registro explicitamente; README atualizado.

## Contexto
- `src/server/client-ip.cjs`: preload com `CLIENT_IP_HEADER`, `applyClientIp` e a instalação única em `http.Server.prototype` (`Symbol.for('web.clientIp.installed')`); é onde o registro é gravado.
- `src/lib/client-ip.ts`: `clientIpFrom(request)`, lê e apara `x-web-client-ip`; ganha a checagem do registro.
- `src/lib/client-ip.test.ts`: testes de `clientIpFrom`; já faz `require('../server/client-ip.cjs')` para comparar o nome do cabeçalho (o que instala o preload no worker).
- `src/server/client-ip.test.ts`: testes de `applyClientIp` e do servidor HTTP com o preload.
- `src/app/api/auth/login/route.ts`, `src/app/api/auth/register/route.ts`: `clientIp: clientIpFrom(request) ?? undefined`; não mudam.
- `src/app/api/auth/login/route.test.ts`, `src/app/api/auth/register/route.test.ts`: testes que enviam `x-web-client-ip` esperando `X-Forwarded-For` sem preload; precisam do registro.
- `Dockerfile`: `CMD ["node", "--require", "./client-ip.cjs", "server.js"]`.
- `package.json`: script `start` = `node --require ./src/server/client-ip.cjs .next/standalone/server.js`.
- `src/server/client-ip-smoke.mjs`: smoke manual com o servidor compilado (`npm run build` antes); não muda.
- `README.md`: item "IP do usuário" descreve o comportamento sem preload em `next dev`.

## Requisitos
- R1: Ao ser carregado, `src/server/client-ip.cjs` grava `globalThis[Symbol.for('web.clientIp.active')] = true`, independente de qualquer requisição, e exporta a chave (`ACTIVE_KEY`, com o mesmo `Symbol`).
- R2: `clientIpFrom` em `src/lib/client-ip.ts` devolve `null` quando `globalThis[Symbol.for('web.clientIp.active')]` não é `true`, mesmo com `x-web-client-ip` preenchido; com o registro, mantém o comportamento atual (valor aparado, ou `null` se ausente ou vazio). A chave usada é a mesma do preload (constante exportada em `src/lib/client-ip.ts`).
- R3: `src/lib/client-ip.test.ts` cobre: sem o registro devolve `null` com `x-web-client-ip` preenchido; com o registro devolve o valor aparado e `null` se ausente ou vazio; a chave de `src/lib/client-ip.ts` é a mesma exportada pelo preload. Cada teste define ou remove o registro explicitamente (antes/depois de cada caso), sem depender de o `require` do preload ter rodado.
- R4: `src/app/api/auth/login/route.test.ts` e `src/app/api/auth/register/route.test.ts`: os testes que esperam `X-Forwarded-For` a partir de `x-web-client-ip` definem o registro (e o removem ao final); cada arquivo ganha um teste em que, sem o registro e com `x-web-client-ip` forjado, a chamada à `api` sai sem `X-Forwarded-For` e o status, o corpo e o `Set-Cookie` da resposta são os mesmos do caso com registro.
- R5: `src/server/client-ip.test.ts` ganha um teste de que, depois do `require` do preload, `globalThis[preload.ACTIVE_KEY]` é `true`.
- R6: Novo `src/server/run-paths.test.ts` lê `Dockerfile` e `package.json` da raiz e falha se o `CMD` do Dockerfile não for `node --require ./client-ip.cjs server.js` (forma exec) ou se o script `start` não contiver `--require ./src/server/client-ip.cjs` antes de `.next/standalone/server.js`.
- R7: No `README.md`, o item "IP do usuário" deixa de dizer que, sem o preload (`next dev`), o cliente consegue escolher o IP, e passa a dizer que nesse caso o `web` não envia IP à `api` (que conta pelo IP do `web`).

## Critérios de aceite
1. (R1, R5) `npm test` passa e inclui o teste de `src/server/client-ip.test.ts` que confere `globalThis[ACTIVE_KEY] === true` após o `require` do preload.
2. (R2, R3) Em `src/lib/client-ip.test.ts`, sem o registro, `clientIpFrom` de uma requisição com `x-web-client-ip: 10.1.1.1` é `null`; com o registro, `'  10.1.1.1 '` vira `'10.1.1.1'` e ausente/vazio dá `null`. Verificar com `npm test`.
3. (R4) Em `route.test.ts` de login e de cadastro há teste sem o registro, com `x-web-client-ip` forjado, cujos cabeçalhos enviados ao `fetch` não contêm `x-forwarded-for` e cuja resposta tem o mesmo status, corpo e `Set-Cookie` do caso com registro; os testes com registro continuam esperando `X-Forwarded-For: 10.1.1.1`. Verificar com `npm test`.
4. (R6) Remover `"--require", "./client-ip.cjs", ` do `CMD` do Dockerfile, ou `--require ./src/server/client-ip.cjs ` do script `start`, faz `npm test` falhar em `src/server/run-paths.test.ts`; com os arquivos versionados, passa.
5. (R1, R2, R6) Com o preload no servidor compilado: `npm run build && node src/server/client-ip-smoke.mjs` termina com código 0 (o smoke exige que a `api` falsa receba `X-Forwarded-For` com o IP do par TCP, então prova que a rota enxerga o registro). Na imagem Docker, o caminho fica coberto pelo `CMD` checado em `src/server/run-paths.test.ts` e pela mesma `client-ip.cjs` copiada para a imagem.
6. (R7) `README.md` não contém mais a frase de que um cliente "consegue escolher o IP" sem o preload e diz que, sem o preload, o `web` não envia IP à `api`.

## Fora de escopo
- Obter o IP real em `next dev` ou outra execução sem o preload.
- Proxy reverso na frente do `web`; mudanças na `api` ou no contrato; IP em outras chamadas à `api`.
- Incluir o smoke com servidor compilado no gate; mudar `client-ip-smoke.mjs`, `Dockerfile` ou `package.json`.

## Premissas
- Registro como flag em `globalThis` com chave `Symbol.for('web.clientIp.active')`: `Symbol.for` é compartilhado entre módulos e bundles no mesmo processo (o preload `.cjs` e a rota compilada pelo Next), não vem da requisição e não é herdado por processos filhos como uma variável de ambiente seria. O smoke (critério 5) confirma que a rota compilada enxerga o registro.
- O teste dos caminhos de execução fica num arquivo novo em `src/server/` porque o `vitest.config.ts` só inclui `src/**/*.test.ts`.
- Testes controlam o registro de forma explícita porque `src/lib/client-ip.test.ts` e `src/server/client-ip.test.ts` fazem `require` do preload, o que grava o registro no worker; depender disso tornaria os casos "sem registro" frágeis.
- As rotas não mudam: já usam `clientIpFrom(request) ?? undefined`, então `null` basta para não enviar `X-Forwarded-For`.

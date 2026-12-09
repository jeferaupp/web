# Plan: ignorar o IP do cliente sem o preload
De: `refine.md` e `spec.md`.
Alvo: `web`.

## Arquivos que mudam
- `src/server/client-ip.cjs`
- `src/server/client-ip.test.ts`
- `src/lib/client-ip.ts`
- `src/lib/client-ip.test.ts`
- `src/app/api/auth/login/route.test.ts`
- `src/app/api/auth/register/route.test.ts`
- `src/server/run-paths.test.ts` (novo)
- `README.md`

## Ordem do trabalho
- [ ] 1. Gravar o registro no preload e testar (R1, R5).
  - Em `src/server/client-ip.cjs`: `const ACTIVE_KEY = Symbol.for('web.clientIp.active')`; no nível do módulo (fora do bloco de instalação em `http.Server.prototype` e fora de qualquer handler), `globalThis[ACTIVE_KEY] = true`. Exportar em `module.exports` junto de `CLIENT_IP_HEADER` e `applyClientIp`. Atualizar o comentário do topo citando o registro.
  - Em `src/server/client-ip.test.ts`: incluir `ACTIVE_KEY: symbol` no tipo do `require('./client-ip.cjs')` e um caso `it('grava o registro de preload ativo em globalThis', ...)` no `describe('client-ip preload')` que confere `(globalThis as Record<symbol, unknown>)[ACTIVE_KEY]` igual a `true` e `ACTIVE_KEY` igual a `Symbol.for('web.clientIp.active')`.
- [ ] 2. `clientIpFrom` exige o registro; ajustar os testes da lib e das rotas no mesmo commit (R2, R3, R4).
  - Em `src/lib/client-ip.ts`: `export const CLIENT_IP_ACTIVE_KEY = Symbol.for('web.clientIp.active')`. Em `clientIpFrom`, antes de ler o cabeçalho, devolver `null` se `(globalThis as Record<symbol, unknown>)[CLIENT_IP_ACTIVE_KEY] !== true`. Resto igual. Comentário em pt-BR explicando que o registro vem do preload e não da requisição.
  - Em `src/lib/client-ip.test.ts`: `beforeEach` remove o registro (`delete` da chave em `globalThis`) e `afterEach` remove de novo, porque o `require` do preload no topo grava o registro no worker. Casos com registro definem `globalThis[CLIENT_IP_ACTIVE_KEY] = true` no início: valor aparado (`'  10.1.1.1 '` vira `'10.1.1.1'`), ausente ou só espaços dá `null`, cabeçalhos de IP do cliente dão `null`. Novo caso sem registro: `x-web-client-ip: 10.1.1.1` dá `null`. Novo caso: `CLIENT_IP_ACTIVE_KEY` é `toBe(preload.ACTIVE_KEY)` (incluir `ACTIVE_KEY: symbol` no tipo do `require`). Manter o caso do nome do cabeçalho.
  - Em `src/app/api/auth/login/route.test.ts` e `src/app/api/auth/register/route.test.ts`: importar `CLIENT_IP_ACTIVE_KEY` de `src/lib/client-ip` (caminho relativo `../../../../lib/client-ip`); funções auxiliares `activatePreload()` (grava `true`) e no `afterEach` existente remover a chave de `globalThis` além de `vi.unstubAllGlobals()`. Os dois testes que esperam `X-Forwarded-For` (`envia à api o IP do cabeçalho interno...` e `requisições com IPs diferentes...`) chamam `activatePreload()` no início.
  - Novo caso em cada arquivo, `it('sem o preload ignora x-web-client-ip forjado e mantém a resposta', ...)`: faz duas chamadas a `POST` com o mesmo corpo e `x-web-client-ip: 10.1.1.1`, a primeira sem registro e a segunda depois de `activatePreload()`, com `fetch` simulado por `vi.fn` que devolve uma resposta nova a cada chamada (login: 200 com `accessToken` e `user`; cadastro: 201 com o usuário, como nos testes existentes). Verifica: cabeçalhos da primeira chamada ao `fetch` sem `x-forwarded-for` (nomes em minúsculas); segunda com `X-Forwarded-For: 10.1.1.1`; `status`, texto do corpo e `headers.getSetCookie()` das duas respostas iguais (no cadastro, ambos `[]`).
  - Tipos: o `tsconfig.json` inclui os testes, então toda leitura, escrita e `delete` da chave em `globalThis`, em `src/lib/client-ip.test.ts` e nos dois `route.test.ts`, usa o cast `globalThis as Record<symbol, unknown>`, para o `next build` seguir verde.
  - Antes do commit deste passo, conferir o servidor compilado (critério de aceite 5): instalar as dependências com `npm ci` se não houver `node_modules`, rodar `npm run build && node src/server/client-ip-smoke.mjs` (usa a porta 3095) e exigir código 0; registrar o resultado no relatório do build. Se falhar, parar e relatar a falha, sem alterar `client-ip-smoke.mjs` nem enfraquecer a checagem do registro. Não incluir no commit arquivos que o build altere por conta própria.
- [ ] 3. Teste dos caminhos de execução versionados (R6).
  - Novo `src/server/run-paths.test.ts`, `describe('caminhos de execução carregam o preload')`. Ler `Dockerfile` e `package.json` com `readFileSync` a partir da raiz resolvida por `fileURLToPath(new URL('../../', import.meta.url))`.
  - Dockerfile: pegar a última linha que começa com `CMD` (após aparar), fazer `JSON.parse` do trecho após `CMD` e comparar com `toEqual(['node', '--require', './client-ip.cjs', 'server.js'])`; forma shell ou JSON inválido faz o teste falhar.
  - `package.json`: `scripts.start` deve conter `--require ./src/server/client-ip.cjs` e o índice dessa substring deve ser menor que o índice de `.next/standalone/server.js` (ambos maiores ou iguais a zero).
  - Não alterar `Dockerfile` nem `package.json`.
- [ ] 4. Atualizar o item "IP do usuário" do `README.md` (R7).
  - Trocar a frase final do item: em `next dev`, sem o preload, o `web` não confia em `x-web-client-ip` e não envia `X-Forwarded-For` à `api`, que conta as tentativas pelo IP do `web`. Remover "consegue escolher o IP". Mencionar que o preload grava um registro no processo e que sem ele o cabeçalho é ignorado.

## Riscos
- Passo 2: vitest isola cada arquivo de teste em worker próprio, mas o `require` do preload no topo de `src/lib/client-ip.test.ts` grava o registro; por isso a remoção explícita em `beforeEach`.
- Passo 2, risco principal: se a rota compilada pelo Next não enxergar o registro gravado pelo preload, o `web` em produção deixa de enviar `X-Forwarded-For`, a `api` conta todos os usuários pelo IP do `web` e o limite de tentativas pode bloquear o login de todos. Os testes unitários definem o registro à mão e não detectam essa falha; só o smoke do passo 2 detecta.
- Passo 3: o teste lê arquivos relativos à raiz do repositório; não depender do diretório atual do processo.

## Prova
```validate
[1] grep -q "ACTIVE_KEY" src/server/client-ip.test.ts && npx vitest run src/server/client-ip.test.ts
[2] grep -q "CLIENT_IP_ACTIVE_KEY" src/lib/client-ip.ts && grep -q "CLIENT_IP_ACTIVE_KEY" src/app/api/auth/login/route.test.ts && grep -q "CLIENT_IP_ACTIVE_KEY" src/app/api/auth/register/route.test.ts && npx vitest run src/lib/client-ip.test.ts src/app/api/auth/login/route.test.ts src/app/api/auth/register/route.test.ts
[3] npx vitest run src/server/run-paths.test.ts
[4] ! grep -q "consegue escolher o IP" README.md && grep -q "não envia" README.md
npm test
```
R1 e R5 pela linha `[1]`; R2, R3 e R4 pela linha `[2]`; R6 pela linha `[3]` (arquivo inexistente faz o vitest falhar); R7 pela linha `[4]`. `npm test` prova o conjunto. O critério de aceite 5 é verificado pelo builder no passo 2, fora do bloco `validate` e do gate.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 09/12/2026 | agente | Rascunho do plano. |
| 09/12/2026 | agente | Revisão: risco da rota compilada, smoke do critério 5 no passo 2 e cast nos testes. |

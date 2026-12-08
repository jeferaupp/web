# Plan: logout por POST /api/auth/logout e botão "Sair" na área protegida
De: `refine.md`, `spec.md` e o contrato da feature `web#4` (`feature-spec.md` do job).
Alvo: `web` (jeferaupp/web), branch `factory/web-8-adicionar-fluxo-de-logout`.

Ambiente assumido: Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Rode `npm ci --no-audit --no-fund` uma vez antes do primeiro passo. Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Não mexer em `src/app/api/auth/login/`, `src/app/api/auth/register/`, `src/app/login/`, `src/app/register/`, `src/app/health/`, `src/lib/http.ts`, `src/lib/session.ts`, `src/lib/api.ts`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `compose.yaml`, `Dockerfile` nem `.github/`. Se `npm run build` reescrever `tsconfig.json`, desfazer com `git checkout -- tsconfig.json`.
- Não acrescentar dependência nem variável de ambiente.
- Comentários em pt-BR; identificadores em inglês. Descrições de teste (`it`) em pt-BR, no estilo de `src/app/api/auth/login/route.test.ts`.

Nomes fixados por este plano (as linhas de prova procuram esses textos literais):
- Rota: `src/app/api/auth/logout/route.ts`, única exportação `export async function POST(request: Request): Promise<Response>`.
- Cookie de expiração: template string com `SESSION_COOKIE` seguido do trecho literal `=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`. Resultado: `session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`.
- Constante nova em `src/lib/messages.ts`: `export const LOGOUT_ERROR_MESSAGE = 'Não foi possível sair. Tente novamente.'`.
- Componente: `src/app/logout-button.tsx`, `export function LogoutButton()`.

## Arquivos que mudam
- `src/app/api/auth/logout/route.ts` (novo)
- `src/app/api/auth/logout/route.test.ts` (novo)
- `src/lib/messages.ts`
- `src/app/logout-button.tsx` (novo)
- `src/app/page.tsx`
- `README.md`

## Ordem do trabalho
- [ ] 1. Criar a rota `POST /api/auth/logout` com os testes, sem tocar no login e no cadastro (R1, R2, R3, R8, R9, R10).
  - `src/app/api/auth/logout/route.ts`: importar `errorResponse` e `hasJsonContentType` de `../../../../lib/http`, `UNSUPPORTED_MEDIA_TYPE_MESSAGE` de `../../../../lib/messages` e `SESSION_COOKIE` de `../../../../lib/session`. Exportar só `POST` (nenhuma outra exportação, nem constante, nem `GET`).
  - Comportamento de `POST(request)`:
    - Primeira linha: se `hasJsonContentType(request)` for falso, devolver `errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)` (sem `Set-Cookie`).
    - Caso contrário, montar o cookie de expiração com o texto fixado acima e devolver `new Response(null, { status: 204, headers: { 'Set-Cookie': cookie } })`.
    - Não ler o corpo (nada de `request.text()`, `request.json()` nem `readJsonObject`), não ler cookies da requisição, não importar `callApi`, `getSessionUser` nem chamar `fetch`. O comentário acima de `POST` (pt-BR, curto) explica que o logout só expira o cookie, com os mesmos atributos do login, e que o `Content-Type` JSON impede outro site de forçar o logout; nenhuma parte do arquivo, comentários incluídos, pode conter a palavra `export` fora da linha de `POST`, nem `fetch`, `callApi`, `getSessionUser`, `readJsonObject`, `accessToken`, `request.text` nem `request.json` (a prova procura esses textos no arquivo).
  - `src/app/api/auth/logout/route.test.ts`, seguindo o padrão de `src/app/api/auth/login/route.test.ts`:
    - Imports: `afterEach, describe, expect, it, vi` de `vitest`; `UNSUPPORTED_MEDIA_TYPE_MESSAGE` de `../../../../lib/messages`; `POST` de `./route`; o módulo inteiro como namespace (`import * as logoutRoute from './route'`); e `POST as loginPOST` de `../login/route`.
    - Constantes: `REQUEST_URL = 'http://localhost/api/auth/logout'`, `EXPIRED_COOKIE = 'session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0'`.
    - Helper `logoutRequest(options: { contentType?: string | null; cookie?: string; body?: string } = {}): Request`. `contentType` padrão `'application/json'`; `body` padrão `''`. Com `contentType` string, envia o cabeçalho `Content-Type` com esse valor e o corpo como string (com corpo vazio, não passar `body`). Com `contentType` `null`, não envia `Content-Type` e passa o corpo como `new TextEncoder().encode(body)` (corpo string faria o `Request` do Node acrescentar `text/plain;charset=UTF-8`). Com `cookie`, envia o cabeçalho `Cookie` com esse valor.
    - Helper `stubRejectingFetch()`: cria `vi.fn()` com `mockRejectedValue(new TypeError('fetch failed'))`, registra com `vi.stubGlobal('fetch', ...)` e devolve o mock (simula a `api` fora do ar). `afterEach` chama `vi.unstubAllGlobals()`.
    - Helper `cookieAttributes(setCookie: string): Record<string, string>`: separa por `;`, descarta o primeiro pedaço (`nome=valor`), tira espaços das pontas, e para cada atributo grava a chave em minúsculas com o valor depois do primeiro `=` em minúsculas (ou `''` sem `=`). Exemplo: `session=x; Path=/; HttpOnly; Secure; SameSite=Lax` vira `{ path: '/', httponly: '', secure: '', samesite: 'lax' }`.
    - Casos de sucesso, `describe('POST /api/auth/logout')`. Em cada um: `stubRejectingFetch()`; status `204`; `await response.text()` igual a `''`; `response.headers.getSetCookie()` igual a `[EXPIRED_COOKIE]`; mock de `fetch` não chamado. Casos, com descrição em pt-BR:
      - `it.each` sobre as linhas `['com cookie session válido', 'session=tok.abc.def']`, `['sem cookie', undefined]`, `['com cookie session inválido', 'session=invalid-token']`, descrição `'204 e expira o cookie %s'`.
      - `it('204 com corpo vazio')` (padrão do helper) e `it('204 com corpo {}')` (`body: '{}'`).
      - `it.each(['application/json; charset=utf-8', 'Application/JSON'])` com descrição `'aceita Content-Type %j e devolve 204'`.
    - `it('Set-Cookie expira session com valor vazio e Max-Age=0')`: o único cookie começa com `session=;` e contém `Max-Age=0`.
    - `it('resposta sem accessToken nem dados do usuário')`: com `cookie: 'session=tok.abc.def'`, o texto do corpo não contém `accessToken` nem `tok.abc.def`, e o texto é `''`.
    - Recusas: `it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', ''])` com descrição `'415 para Content-Type %j sem Set-Cookie'`, com `cookie: 'session=tok.abc.def'` e `body: '{}'`; e `it('415 sem Content-Type sem Set-Cookie')` com `contentType: null`, conferindo antes do `POST` que `request.headers.get('content-type')` é `null`. Em cada recusa: `stubRejectingFetch()`; status `415`; `await response.json()` igual a `{ statusCode: 415, message: UNSUPPORTED_MEDIA_TYPE_MESSAGE, error: 'Unsupported Media Type' }`; `getSetCookie()` igual a `[]`; mock de `fetch` não chamado.
    - `it('módulo da rota não exporta GET')`: `'GET' in logoutRoute` é falso e `Object.keys(logoutRoute)` igual a `['POST']`.
    - Paridade (R9), `it('Set-Cookie do logout tem Path, HttpOnly, SameSite e Secure iguais aos do login')`: registrar com `vi.stubGlobal('fetch', ...)` um mock que resolve com um `Response` JSON `200` de corpo `{ accessToken: 'tok.abc.def', user: { id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' } }` (como `jsonResponse` do teste do login); chamar `loginPOST` com `new Request('http://localhost/api/auth/login', ...)` com `Content-Type: application/json` e corpo `JSON.stringify({ email: 'ana@ex.com', password: 'segredo123' })`; chamar `POST(logoutRequest())`; com `cookieAttributes` nos dois primeiros `getSetCookie()`, verificar que `path`, `httponly`, `samesite` e `secure` são iguais nos dois (comparando o objeto com só essas quatro chaves; ausente vira `undefined` nos dois). Também conferir que o cookie do login tem `path` igual a `'/'`, para o teste não passar com os dois vazios.
  - Não alterar nada em `src/app/api/auth/login/` nem em `src/app/api/auth/register/`.
- [ ] 2. Criar a mensagem de erro e o componente cliente `LogoutButton` (R4, R5, R7).
  - `src/lib/messages.ts`: acrescentar ao fim `LOGOUT_ERROR_MESSAGE` com o texto fixado acima. As constantes atuais não mudam.
  - `src/app/logout-button.tsx`, seguindo `src/app/login/login-form.tsx`:
    - Primeira linha `'use client'`. Importar `useState` de `react` e `LOGOUT_ERROR_MESSAGE` de `../lib/messages`.
    - `export function LogoutButton()` com estados `pending` (boolean, inicia `false`) e `error` (`string | null`, inicia `null`).
    - `async function handleClick()`: `setPending(true)` e `setError(null)` (limpa erro anterior antes de chamar); dentro de `try`, `const response = await fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })`; se `response.status === 204`, chamar `window.location.assign('/login')` e `return` (com comentário pt-BR: carga completa, sem cache do roteador cliente da página protegida); qualquer outro status cai no erro. No `catch`, mesmo erro. Fora do `try`, nos dois casos de falha: `setError(LOGOUT_ERROR_MESSAGE)` e `setPending(false)`.
    - Render (fragmento): `<button type="button" onClick={handleClick} disabled={pending}>` com o texto `{pending ? 'Saindo' : 'Sair'}` e com as classes do botão de `login-form.tsx` (`cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60`) com `mt-6 w-full` acrescentado no fim do `className`, depois da sequência copiada (nunca no meio dela, porque a prova procura os trechos contíguos). Com `error` diferente de `null`, abaixo do botão, `<div role="alert">` com as classes do alerta de `login-form.tsx` (`mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800`) contendo um `<p>` com a mensagem.
- [ ] 3. Mostrar o botão "Sair" na área protegida (R6).
  - `src/app/page.tsx`: acrescentar `import { LogoutButton } from './logout-button'` e renderizar `<LogoutButton />` logo depois do `<p>` com "Olá, {user.name}", dentro do mesmo `div`. A leitura do cookie, o `getSessionUser`, o `redirect('/login')` sem sessão e o `dynamic = 'force-dynamic'` ficam como estão. A página continua componente de servidor (sem `'use client'`).
- [ ] 4. Descrever o logout no `README.md` (R11).
  - Linha `- Páginas:` passa a ser (texto exato entre as crases duplas):
    `` - Páginas: `/` (área protegida com o botão "Sair"; sem sessão válida redireciona para `/login`), `/login`, `/register`. ``
  - Linha `- Endpoints:` passa a ser:
    `` - Endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /health`. ``
  - Logo depois da linha que começa com ``- Cookie `session`:``, acrescentar:
    `` - Logout: `POST /api/auth/logout` só aceita `Content-Type: application/json` (mesma regra e mesmo `415` de login e cadastro) e ignora o corpo. Responde `204` sem corpo, com `Set-Cookie` que expira `session` (`Max-Age=0`) com os mesmos atributos do cookie do login. Funciona sem cookie ou com cookie inválido e não chama a `api`. `GET /api/auth/logout` não encerra a sessão. O token não é revogado: continua válido na `api` até expirar (1 hora). ``
  - O parágrafo que começa com "Cadastro e login exigem a `api`" passa a ser (texto exato entre as crases duplas):
    `` Cadastro e login exigem a `api` no mesmo stack, subida pelo `compose.yaml` do workspace. Sozinho, `/` redireciona para `/login`, cadastro e login devolvem `502` e o logout funciona (responde `204`), porque não chama a `api`. ``
    A frase antiga "os endpoints de sessão devolvem `502`" some do arquivo: o logout é endpoint de sessão e responde `204` sem a `api`.
  - Nada mais muda no README.

## Riscos
- Passo 1: o `Request` do Node acrescenta `text/plain;charset=UTF-8` a corpo `string` sem cabeçalho; por isso o caso sem `Content-Type` usa `Uint8Array` e confere `headers.get('content-type')` nulo antes do `POST`.
- Passo 1: o Next.js aceita só exportações conhecidas em `route.ts`; qualquer constante exportada quebraria o build e o teste de `Object.keys`. O `GET` fica com o `405` automático.
- Passo 1: a paridade depende de o login continuar com `Path=/; HttpOnly; Secure; SameSite=Lax`; o login não muda neste job (R10) e a prova final confere com `git diff`.
- Passo 2: sem ambiente de DOM no Vitest, o componente só é provado por leitura (greps) e pelo `npm run build`, que já no passo 2 faz a checagem de tipos de todos os arquivos do `tsconfig.json` (inclusive `logout-button.tsx` ainda sem uso); `npx tsc --noEmit` não é usado porque depende do `next-env.d.ts`, gerado só pelo build; não acrescentar dependência de teste de componente.
- Passos 2 e 3: `npm run build` pode reescrever `tsconfig.json`; desfazer antes do commit.
- Os testes de ponta a ponta em `tests/integration/web-4/` do workspace rodam no gate: exigem `204`, o cookie expirado com os atributos do login, `415` para os tipos recusados e o texto `Sair` no HTML de `/`.

## Prova
```validate
[1] npm ci --no-audit --no-fund && npx vitest run src/app/api/auth/logout
[1] test "$(grep -c 'export' src/app/api/auth/logout/route.ts)" -eq 1 && grep -qE '^export async function POST\(request: Request\): Promise<Response>' src/app/api/auth/logout/route.ts
[1] grep -qF '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0' src/app/api/auth/logout/route.ts && grep -qF 'SESSION_COOKIE' src/app/api/auth/logout/route.ts && grep -qF 'status: 204' src/app/api/auth/logout/route.ts
[1] grep -qF 'errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)' src/app/api/auth/logout/route.ts && grep -qF 'hasJsonContentType(request)' src/app/api/auth/logout/route.ts
[1] test -f src/app/api/auth/logout/route.ts && ! grep -qE 'fetch|callApi|getSessionUser|request\.(text|json)|readJsonObject|accessToken' src/app/api/auth/logout/route.ts
[1] grep -qF "'text/plain'" src/app/api/auth/logout/route.test.ts && grep -qF "'application/x-www-form-urlencoded'" src/app/api/auth/logout/route.test.ts && grep -qF "'multipart/form-data'" src/app/api/auth/logout/route.test.ts && grep -qF 'TextEncoder' src/app/api/auth/logout/route.test.ts
[1] grep -qiF 'charset=utf-8' src/app/api/auth/logout/route.test.ts && grep -qF "'Application/JSON'" src/app/api/auth/logout/route.test.ts && grep -qF 'Max-Age=0' src/app/api/auth/logout/route.test.ts && grep -qF "'GET'" src/app/api/auth/logout/route.test.ts
[1] grep -qF "from '../login/route'" src/app/api/auth/logout/route.test.ts && grep -qF 'session=invalid-token' src/app/api/auth/logout/route.test.ts && grep -qF 'mockRejectedValue' src/app/api/auth/logout/route.test.ts && grep -qF 'accessToken' src/app/api/auth/logout/route.test.ts
[2] grep -qF "export const LOGOUT_ERROR_MESSAGE = 'Não foi possível sair. Tente novamente.'" src/lib/messages.ts
[2] head -n 1 src/app/logout-button.tsx | grep -qF "'use client'" && grep -qE '^export function LogoutButton\(\)' src/app/logout-button.tsx
[2] grep -qF "fetch('/api/auth/logout'" src/app/logout-button.tsx && grep -qF "'Content-Type': 'application/json'" src/app/logout-button.tsx && grep -qF "body: '{}'" src/app/logout-button.tsx && grep -qF 'response.status === 204' src/app/logout-button.tsx && grep -qF "window.location.assign('/login')" src/app/logout-button.tsx
[2] grep -qF 'type="button"' src/app/logout-button.tsx && grep -qF "'Saindo'" src/app/logout-button.tsx && grep -qF "'Sair'" src/app/logout-button.tsx && grep -qF 'disabled={pending}' src/app/logout-button.tsx
[2] grep -qF 'role="alert"' src/app/logout-button.tsx && grep -qF 'LOGOUT_ERROR_MESSAGE' src/app/logout-button.tsx && grep -qF 'setError(null)' src/app/logout-button.tsx && grep -qF 'setPending(false)' src/app/logout-button.tsx
[2] grep -qF 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700' src/app/logout-button.tsx && grep -qF 'disabled:cursor-not-allowed disabled:opacity-60' src/app/logout-button.tsx && grep -qF 'bg-gray-900' src/app/logout-button.tsx
[2] test -f src/app/logout-button.tsx && npm ci --no-audit --no-fund && npm run build
[3] grep -qF "import { LogoutButton } from './logout-button'" src/app/page.tsx && grep -qF '<LogoutButton />' src/app/page.tsx && grep -qF "redirect('/login')" src/app/page.tsx && ! grep -qF "'use client'" src/app/page.tsx
[3] test "$(grep -n 'Olá, {user.name}' src/app/page.tsx | cut -d: -f1)" -lt "$(grep -n '<LogoutButton />' src/app/page.tsx | cut -d: -f1)"
[3] grep -qF '<LogoutButton />' src/app/page.tsx && npm ci --no-audit --no-fund && npm run build
[4] grep -qF 'POST /api/auth/logout' README.md && grep -qF '204' README.md && grep -qF 'Max-Age=0' README.md && grep -qF '1 hora' README.md
[4] ! grep -qF 'os endpoints de sessão devolvem' README.md && grep -qF 'cadastro e login devolvem `502` e o logout funciona (responde `204`)' README.md
[4] grep -qF 'GET /api/auth/logout' README.md && grep -qF 'não chama a `api`' README.md && grep -qF 'botão "Sair"' README.md && grep -qF 'mesmos atributos do cookie do login' README.md
npm ci --no-audit --no-fund
git diff --quiet origin/main -- src/app/api/auth/login src/app/api/auth/register src/lib/http.ts src/lib/session.ts
npm test
npm run build
docker compose config -q
```
R1 é provado pelas linhas `[1]` que exigem uma única exportação (`POST`), a checagem `hasJsonContentType` com `errorResponse(415, ...)`, e pelos casos de recusa e de `Object.keys` rodados por `npx vitest run src/app/api/auth/logout`. R2 pela linha `[1]` do cookie literal com `SESSION_COOKIE` e `status: 204` e pelos casos de sucesso (cookie válido, sem cookie, inválido, corpo vazio, `{}`, `charset=utf-8`, `Application/JSON`) no `vitest`. R3 pela linha `[1]` que proíbe `fetch`, `callApi`, `getSessionUser`, leitura do corpo e `accessToken` na rota, e pelo stub que rejeita e não é chamado nos testes. R8 pelas linhas `[1]` que procuram cada caso no arquivo de teste e pelo `vitest`. R9 pela linha `[1]` que exige o import do login no teste e pelo teste de paridade rodado no `vitest`. R10 pela linha final `git diff --quiet` sobre login e cadastro. R4, R5 e R7 pelas linhas `[2]` (fetch, `204`, `window.location.assign('/login')`, `type="button"`, "Saindo", `role="alert"`, `LOGOUT_ERROR_MESSAGE`, limpeza do erro, classes de foco e de desabilitado) e pela linha `[2]` do build, que checa os tipos do componente. R6 pelas linhas `[3]` (import, posição depois de "Olá", `redirect('/login')` mantido, página sem `'use client'`, build). R11 pelas linhas `[4]`, inclusive a que exige a troca da frase do `502` para não contradizer o logout sem a `api`. O fluxo no navegador (teclado, voltar e recarregar, modo offline) e o texto `Sair` no HTML de `/` com sessão real ficam com os testes de `tests/integration/web-4/` no gate e com a verificação manual dos critérios 6 a 8 da spec.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | Build do passo 3 condicionado ao uso de `LogoutButton`; lista completa de textos proibidos na rota. |
| 08/12/2026 | agente | Revisão: passo 4 troca a frase do `502` no README (logout responde `204` sem a `api`) com prova `[4]`; build no passo 2 para checar tipos; `mt-6 w-full` no fim do `className`; rota sem a palavra `export` fora de `POST`. |

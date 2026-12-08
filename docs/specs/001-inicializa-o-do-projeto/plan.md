# Plan: web Next.js com cadastro, login e área protegida por sessão
De: `refine.md`, `feature-spec.md` e `spec.md` (issue #1 do `web`).
Alvo: `web` (jeferaupp/web), branch `factory/web-1-inicializa-o-do-projeto`.

Ambiente assumido: Linux/WSL2, Node 24.18 (npm 11), Docker Compose v2.20+ (testado com v5.3), acesso ao registry do npm.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Não rode `create-next-app` nem outro gerador. Escreva os arquivos com a ferramenta de escrita, não com heredoc.
- Imports sempre relativos (sem alias `@/`). Não use `import 'server-only'` (quebra no Vitest). Nos testes, importe `describe`, `it`, `expect`, `vi`, `beforeEach` e `afterEach` de `vitest` explicitamente (sem globals).
- Route handlers usam o `Request` e o `Response` padrão da Web (`Response.json(body, { status, headers })`), sem `NextRequest`, `NextResponse` nem `cookies()` de `next/headers`: assim os testes chamam `POST(new Request(url, init))` direto.
- Nos testes, troque o `fetch` com `vi.stubGlobal('fetch', vi.fn(...))` e desfaça com `vi.unstubAllGlobals()` e `vi.unstubAllEnvs()` no `afterEach`. Leia cookies da resposta com `response.headers.getSetCookie()`.
- As palavras `NEXT_PUBLIC_`, `API_INTERNAL_URL`, `cacheComponents`, `ppr`, `container_name` e `depends_on` só aparecem onde o plano exige (`API_INTERNAL_URL` em `src/lib/api.ts`, nos testes e no `compose.yaml`), nunca em comentários de outros arquivos: as linhas de prova procuram esses textos.
- As linhas com `docker compose` constroem a imagem e podem levar alguns minutos: rode-as com timeout de 10 minutos.

## Arquivos que mudam
- `app.py` (removido)
- `tests/test_app.py` (removido)
- `.gitignore`
- `.dockerignore`
- `Dockerfile`
- `compose.yaml`
- `.github/workflows/checks.yml`
- `README.md`
- `package.json` (novo)
- `package-lock.json` (novo)
- `tsconfig.json` (novo)
- `next.config.ts` (novo)
- `vitest.config.ts` (novo)
- `src/app/layout.tsx` (novo)
- `src/app/health/route.ts` (novo)
- `src/app/health/route.test.ts` (novo)
- `src/lib/messages.ts` (novo)
- `src/lib/api.ts` (novo)
- `src/lib/api.test.ts` (novo)
- `src/lib/http.ts` (novo)
- `src/app/api/auth/register/route.ts` (novo)
- `src/app/api/auth/register/route.test.ts` (novo)
- `src/app/api/auth/login/route.ts` (novo)
- `src/app/api/auth/login/route.test.ts` (novo)
- `src/lib/session.ts` (novo)
- `src/lib/session.test.ts` (novo)
- `src/app/page.tsx` (novo)
- `src/lib/error-message.ts` (novo)
- `src/lib/error-message.test.ts` (novo)
- `src/app/login/page.tsx` (novo)
- `src/app/login/login-form.tsx` (novo)
- `src/app/register/page.tsx` (novo)
- `src/app/register/register-form.tsx` (novo)

## Ordem do trabalho
- [ ] 1. Trocar o app Python pelo esqueleto Next.js com `/health`, Vitest e CI em Node (R1, R2, R3, R12, R16).
  - `git rm app.py tests/test_app.py`; a pasta `tests/` deixa de existir. Não criar `public/`, script `lint`, script `typecheck` nem arquivo de lint ou formatação.
  - `.gitignore` inteiro passa a ter, nesta ordem: `node_modules/`, `.next/`, `.env`, `next-env.d.ts`, `*.tsbuildinfo`. Nada de Python. Decisão: `next-env.d.ts` não é versionado (o `next build` o gera).
  - `package.json`: `"name": "web"`, `"version": "0.1.0"`, `"private": true`, `"description": "Web Next.js: cadastro, login e área protegida por sessão."`, `"license": "UNLICENSED"`, `"engines": {"node": ">=24"}`. Scripts exatos: `"build": "next build"`, `"start": "node .next/standalone/server.js"`, `"test": "vitest run"`. Sem `"type"`.
    - `dependencies` (versões fixas, sem `^`): `next` 16.5.1, `react` 19.3.1, `react-dom` 19.3.1.
    - `devDependencies` (fixas): `@types/node` 24.19.4, `@types/react` 19.3.3, `@types/react-dom` 19.3.0, `typescript` 6.0.3, `vite` 8.4.2 (peer do Vitest, fixado aqui), `vitest` 5.1.2.
    - Gerar o lock com `npm install --no-audit --no-fund`; não editar o lock à mão. Conferir que nenhuma versão no `package.json` ganhou `^`.
  - `tsconfig.json` no formato padrão do Next: `compilerOptions` com `target` `ES2017`, `lib` `["dom", "dom.iterable", "esnext"]`, `allowJs` true, `skipLibCheck` true, `strict` true, `noEmit` true, `esModuleInterop` true, `module` `esnext`, `moduleResolution` `bundler`, `resolveJsonModule` true, `isolatedModules` true, `jsx` `react-jsx`, `incremental` true, `plugins` `[{"name": "next"}]`; `include` `["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts", ".next/dev/types/**/*.ts"]`; `exclude` `["node_modules"]`. Sem `paths` nem `baseUrl`.
    - Rodar `npm run build` uma vez. Se o Next reescrever `tsconfig.json`, manter a versão que ele deixou e commitá-la; a linha `[1]` que compara o `sha256sum` de `tsconfig.json` antes e depois do build falha se o build ainda alterar o arquivo.
  - `next.config.ts`: objeto tipado com `import type { NextConfig } from 'next'`, export default, com `output: 'standalone'` e `poweredByHeader: false`. Não ativar `cacheComponents`, `ppr` nem outra opção experimental.
  - `vitest.config.ts`: `defineConfig` de `vitest/config`, com `test.include` `['src/**/*.test.ts']` e `test.environment` `'node'`. Sem globals.
  - `src/app/layout.tsx`: root layout de servidor, `export const metadata` com `title: 'Web'`; renderiza `html lang="pt-BR"` e `body` com `children`. Sem CSS importado.
  - `src/app/health/route.ts`: `export const dynamic = 'force-dynamic'` e `export function GET(): Response` que devolve `200` com corpo texto `ok` e `Content-Type: text/plain; charset=utf-8`. Não importa `src/lib/api.ts`.
  - `src/app/health/route.test.ts`: `describe('GET /health')`, caso `responde 200 com ok sem chamar a api`: troca `fetch` por um `vi.fn()`, chama `GET()`, confere status `200`, corpo `ok` e que o dublê não foi chamado.
  - `.github/workflows/checks.yml`: manter `name`, `on` (`pull_request`, `push` em `main`) e `permissions: contents: read`. Passos: `actions/checkout@v7`; `actions/setup-node@v7` com `node-version: '24'` e `cache: npm`; `npm ci`; `npm run typecheck --if-present`; `npm run build`; `npm test`; `docker compose config -q`. Nenhuma menção a Python.
  - Não mexer ainda em `Dockerfile`, `.dockerignore` e `compose.yaml` (passo 2).
- [ ] 2. Trocar a imagem e o compose para o app Next standalone (R3, R14, R15).
  - `.dockerignore`: primeira linha `*`; depois liberar `!package.json`, `!package-lock.json`, `!tsconfig.json`, `!next.config.ts`, `!src/`; por fim excluir de novo `src/**/*.test.ts`.
  - `Dockerfile` em dois estágios, com comentários em pt-BR:
    - Estágio `build` sobre `node:24-alpine`, `WORKDIR /app`, `ENV NEXT_TELEMETRY_DISABLED=1`; copia `package.json` e `package-lock.json`, roda `npm ci --no-audit --no-fund`; copia `tsconfig.json`, `next.config.ts` e `src`; roda `npm run build`.
    - Estágio final sobre `node:24-alpine`, `WORKDIR /app`, `ENV NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, `HOSTNAME=0.0.0.0` e `PORT=3000`; copia do estágio `build`, com `--chown=node:node`, `/app/.next/standalone` para `./` e `/app/.next/static` para `./.next/static`; sem `public/`. `USER node`, `EXPOSE 3000`, `CMD ["node", "server.js"]`.
  - `compose.yaml`: trocar o comentário do topo por `# Sem nome fixo de container: o nome do projeto (-p) isola execuções simultâneas.` (o texto não pode conter as palavras checadas pela linha `[2]`); só o serviço `web` com `build: .`, `init: true` (comentário: repassa o SIGTERM ao Node), `ports` `"127.0.0.1:${WEB_PORT:-3001}:3000"`, `environment` `API_INTERNAL_URL: ${WEB_API_INTERNAL_URL:-http://api:3000}` (comentário: `api` é o serviço da `api` no stack do workspace), healthcheck `["CMD", "node", "-e", "fetch('http://127.0.0.1:3000/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]` com `interval: 2s`, `timeout: 3s`, `retries: 30` (mesmo padrão de `compose.yaml` do repo `api`). Sem `container_name` e sem `depends_on`.
- [ ] 3. Criar o cliente da `api`, as mensagens e o endpoint de cadastro com testes (R4, R5, R7, R13).
  - `src/lib/messages.ts` exporta constantes pt-BR exatas:
    - `INVALID_BODY_MESSAGE = 'Corpo da requisição inválido: envie um objeto JSON.'`
    - `API_UNAVAILABLE_MESSAGE = 'Serviço de autenticação indisponível. Tente novamente mais tarde.'`
    - `NETWORK_ERROR_MESSAGE = 'Não foi possível conectar. Verifique sua conexão e tente novamente.'` (usada pelas telas no passo 6).
  - `src/lib/api.ts` é o único módulo que lê `API_INTERNAL_URL`:
    - `export type User = { id: string; name: string; email: string }`.
    - `export type ApiResponse = { status: number; body: unknown }`.
    - `export function apiBaseUrl(): string`: lê `process.env.API_INTERNAL_URL` a cada chamada (nunca no topo do módulo), usa `http://api:3000` quando ausente ou vazio, remove `/` final.
    - `export async function callApi(path: string, options: { method: 'GET' | 'POST'; json?: Record<string, unknown>; token?: string }): Promise<ApiResponse>`: `fetch(apiBaseUrl() + path)` com `cache: 'no-store'`, `signal: AbortSignal.timeout(5000)`, `Accept: application/json`, `Content-Type: application/json` e corpo `JSON.stringify(json)` quando há `json`, `Authorization: Bearer` seguido do token quando há `token`. Lê o corpo como texto e faz `JSON.parse`; texto vazio ou JSON inválido vira `body: null`. Erro do `fetch` (rede, DNS, timeout) propaga como exceção.
    - `export function isUser(value: unknown): value is User` (objeto com `id`, `name` e `email` string) e `export function toUser(value: User): User` que copia só esses três campos.
    - `export function isErrorBody(value: unknown): boolean`: objeto com `message` string não vazia ou lista não vazia de strings.
    - Sem prefixo `NEXT_PUBLIC_` em lugar nenhum de `src/`.
  - `src/lib/http.ts`:
    - `export function errorResponse(status: 400 | 502, message: string): Response` com corpo `{"statusCode": status, "message": message, "error": "Bad Request"}` para 400 e `"error": "Bad Gateway"` para 502.
    - `export async function readJsonObject(request: Request): Promise<Record<string, unknown> | null>`: lê `request.text()`, faz `JSON.parse` em `try`; devolve `null` para JSON inválido, `null`, array ou primitivo.
    - `export function pick(source: Record<string, unknown>, keys: readonly string[]): Record<string, unknown>`: copia só as chaves presentes em `source`.
  - `src/app/api/auth/register/route.ts`: `export async function POST(request: Request): Promise<Response>`.
    - Corpo de `readJsonObject` nulo: `errorResponse(400, INVALID_BODY_MESSAGE)` sem chamar a `api`.
    - Chama `callApi('/auth/register', { method: 'POST', json: pick(body, ['name', 'email', 'password']) })` dentro de `try`; exceção vira `errorResponse(502, API_UNAVAILABLE_MESSAGE)`.
    - `201` com `isUser(body)`: `Response.json(toUser(body), { status: 201 })`, sem `Set-Cookie`.
    - `400` ou `409` com `isErrorBody(body)`: `Response.json(body, { status })`, mesmo corpo.
    - Qualquer outro caso (outro status, corpo fora do formato, `body` nulo): `errorResponse(502, API_UNAVAILABLE_MESSAGE)`. Nunca registrar nem devolver a senha.
  - `src/lib/api.test.ts`: `usa http://api:3000 quando API_INTERNAL_URL não está definida`, `lê API_INTERNAL_URL a cada chamada` (com `vi.stubEnv` trocando o valor entre duas chamadas, conferindo a URL passada ao dublê), `envia Authorization Bearer quando há token`, `devolve body null para resposta que não é JSON`.
  - `src/app/api/auth/register/route.test.ts` (URL do `Request`: `http://localhost/api/auth/register`, método `POST`):
    - `201 com User e sem Set-Cookie`: dublê devolve `201` com `{id, name, email, passwordHash}`; resposta `201`, corpo exatamente `{id, name, email}`, `getSetCookie()` vazio.
    - `repassa 400 com o mesmo corpo` e `repassa 409 com o mesmo corpo` (`{"statusCode":409,"message":"Este e-mail já está cadastrado.","error":"Conflict"}`), comparando com `toEqual`.
    - `repassa só name, email e password`: corpo com campo extra `role`; o JSON enviado ao dublê tem só as três chaves.
    - `JSON inválido devolve 400 sem chamar a api` (corpo `nao-json`), `array devolve 400 sem chamar a api`, conferindo `message` igual a `INVALID_BODY_MESSAGE` e `statusCode` 400.
    - `api inalcançável devolve 502`: dublê rejeita com `TypeError('fetch failed')`; status `502`, `message` igual a `API_UNAVAILABLE_MESSAGE`, corpo sem a senha enviada.
    - `status inesperado da api devolve 502` (dublê devolve `500`).
- [ ] 4. Criar o endpoint de login que define o cookie `session`, com testes (R6, R7, R13).
  - `src/app/api/auth/login/route.ts`: `export async function POST(request: Request): Promise<Response>`.
    - Corpo inválido: `errorResponse(400, INVALID_BODY_MESSAGE)` sem chamar a `api`.
    - `callApi('/auth/login', { method: 'POST', json: pick(body, ['email', 'password']) })` em `try`; exceção vira `502`.
    - `200` com `accessToken` string não vazia e `isUser(user)`: `Response.json({ user: toUser(user) }, { status: 200, headers })` com cabeçalho `Set-Cookie` exatamente `session=` + `encodeURIComponent(accessToken)` + `; Path=/; HttpOnly; SameSite=Lax`. Sem `Secure`, sem `Max-Age`, sem `Expires`. O token não aparece no corpo.
    - `400` ou `401` com `isErrorBody(body)`: mesmo status e corpo, sem `Set-Cookie`.
    - Outros casos: `errorResponse(502, API_UNAVAILABLE_MESSAGE)` sem `Set-Cookie`.
  - `src/app/api/auth/login/route.test.ts`:
    - `200 com user, sem accessToken no corpo e com cookie session`: dublê devolve `200` com `{"accessToken": "tok.abc.def", "user": {id, name, email}}`; corpo `toEqual({ user })`; texto do corpo não contém `accessToken` nem `tok.abc.def`; `getSetCookie()` tem um item que começa com `session=tok.abc.def`, contém `HttpOnly`, `Path=/` e `SameSite=Lax` e não contém `Secure`.
    - `repassa 401 sem cookie` (`{"statusCode":401,"message":"E-mail ou senha inválidos.","error":"Unauthorized"}`) e `repassa 400 sem cookie`, com `getSetCookie()` vazio.
    - `repassa só email e password` (corpo com `name` extra).
    - `JSON inválido devolve 400 sem chamar a api`, `api inalcançável devolve 502 sem cookie`, `200 sem accessToken devolve 502 sem cookie`.
- [ ] 5. Criar a verificação de sessão e a área protegida `/` (R8, R13).
  - `src/lib/session.ts`: `export const SESSION_COOKIE = 'session'` e `export async function getSessionUser(token: string | undefined): Promise<User | null>`.
    - Token ausente ou vazio: `null` sem chamar a `api`.
    - `callApi('/auth/me', { method: 'GET', token })` em `try`; exceção vira `null`.
    - `200` com `isUser(body)`: `toUser(body)`; qualquer outro caso: `null`.
  - `src/lib/session.test.ts`: `sem cookie devolve null sem chamar a api`, `auth/me com 401 devolve null`, `fetch que lança erro devolve null`, `auth/me com 200 devolve o User` (conferindo URL terminando em `/auth/me` e cabeçalho `Authorization` igual a `Bearer tok.abc.def`), `auth/me com 200 fora do formato devolve null`.
  - `src/app/page.tsx`: componente de servidor `async` (sem `'use client'`), `export const dynamic = 'force-dynamic'`.
    - `const store = await cookies()` (de `next/headers`; no Next 16 `cookies()` é assíncrono), lê `store.get(SESSION_COOKIE)?.value`, chama `getSessionUser`.
    - Usuário `null`: `redirect('/login')` de `next/navigation`, fora de qualquer `try/catch` (o `redirect` funciona lançando exceção).
    - Com usuário: `main` com `h1` `Área protegida` e um parágrafo `Olá, ` seguido de `{user.name}` (texto React, escapado). Não renderiza `id`, `email`, token nem cookie, e não passa nada a componente cliente.
  - Não criar `src/app/loading.tsx` nem `Suspense` em volta da página.
- [ ] 6. Criar as telas `/login` e `/register` com os formulários (R9, R10, R11).
  - `src/lib/error-message.ts`: `export function errorMessages(body: unknown): string[]`. `message` string não vazia vira lista de um item; lista de strings vira a lista sem itens vazios; qualquer outro caso devolve `['Não foi possível concluir. Tente novamente.']`.
  - `src/lib/error-message.test.ts`: `message string`, `message lista`, `corpo sem message usa o texto padrão`.
  - `src/app/login/page.tsx` e `src/app/register/page.tsx`: componentes de servidor estáticos (sem `cookies()`, sem chamar a `api`), com `export const metadata` (`title` `Entrar` e `Criar conta`), `main` com `h1` (`Entrar` e `Criar conta`) e o formulário cliente.
  - `src/app/login/login-form.tsx` (`'use client'`, `export function LoginForm()`):
    - `<form method="post">` sem `noValidate` (validação nativa ligada) e com `onSubmit` que chama `preventDefault`. O `method="post"` é obrigatório: se a pessoa enviar antes da hidratação, o envio nativo não coloca e-mail e senha na URL. Não criar rota nem tratamento para o envio sem JavaScript.
    - Campos: `label` `E-mail` com `htmlFor="email"` e `input id="email" name="email" type="email" autoComplete="email" required`; `label` `Senha` com `htmlFor="password"` e `input id="password" name="password" type="password" autoComplete="current-password" required`.
    - Botão `type="submit"` com texto `Entrar` (`Entrando` enquanto envia), `disabled` enquanto a requisição está em andamento.
    - Envio: `fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body })` com `email` e `password` lidos do `FormData`. `200`: `window.location.assign('/')` (carga completa, sem `router.push`). Outro status: lê o JSON (falha de leitura conta como corpo vazio), guarda `errorMessages(body)` no estado e reabilita o botão. `fetch` que lança: mostra `NETWORK_ERROR_MESSAGE`.
    - Erros num `div role="alert"`, cada mensagem num `p`; o `div` só aparece quando há erro.
    - Link `a href="/register"` com texto `Criar conta`.
  - `src/app/register/register-form.tsx` (`'use client'`, `export function RegisterForm()`): igual ao de login, inclusive o `<form method="post">`, com campos `Nome` (`id="name" name="name" type="text" autoComplete="name" required`), `E-mail` (`type="email" autoComplete="email"`) e `Senha` (`type="password" autoComplete="new-password" required minLength={8}`); envia `name`, `email` e `password` para `/api/auth/register`; `201` leva a `window.location.assign('/login')`; botão `Criar conta` (`Criando conta` enquanto envia); link `a href="/login"` com texto `Entrar`.
  - Os formulários nunca guardam a senha fora do `FormData` do envio e nunca a mostram.
  - Os formulários e as páginas `/login` e `/register` não importam `src/lib/api.ts` nem `src/lib/session.ts` (o Next empacotaria o módulo para o navegador); podem importar `src/lib/messages.ts` e `src/lib/error-message.ts`.
- [ ] 7. Reescrever o README para o app Next.js (R17).
  - Em pt-BR: stack (Next.js 16 App Router, React 19, TypeScript, Vitest, Node 24); páginas `/`, `/login`, `/register`; endpoints `POST /api/auth/register`, `POST /api/auth/login`, `GET /health`; cookie `session` (`HttpOnly`, `SameSite=Lax`, sem `Secure` no stack local); variáveis `API_INTERNAL_URL` (padrão `http://api:3000`), `WEB_PORT` (padrão `3001`) e `WEB_API_INTERNAL_URL`.
  - Dizer que cadastro e login exigem a `api` no mesmo stack, subida pelo `compose.yaml` do workspace; sozinho, `/` redireciona para `/login` e os endpoints de sessão devolvem `502`.
  - Bloco de comandos com SO e versões assumidas (Linux/WSL2, Node 24, npm 11, Docker Compose v2.20+): `npm ci`, `npm test`, `npm run build`, `docker compose up -d --build --wait`, `docker compose down -v`.
  - Não citar `/items`, `app.py` nem Python.

## Riscos
- Passo 1: `typescript` 6.0.3 pode ser recusado pelo `next build`. Se o build falhar por versão do TypeScript, usar `typescript` 5.9.3 fixo e registrar no commit.
- Passo 1: o `next build` reescreve `tsconfig.json` e gera `next-env.d.ts`. Commitar o `tsconfig.json` que o Next deixar; `next-env.d.ts` e `*.tsbuildinfo` ficam no `.gitignore`.
- Passo 1: se o Next detectar outro lockfile acima do worktree e gerar `server.js` fora de `.next/standalone/`, definir `outputFileTracingRoot` e `turbopack.root` em `next.config.ts` com o mesmo valor `process.cwd()`. A linha `[1]` com `test -f .next/standalone/server.js` detecta o problema.
- Passo 2: o healthcheck usa `node` dentro da imagem; a imagem alpine não tem `curl`.
- Passos 3 e 4: o Vitest com `vi.stubGlobal('fetch')` precisa do `afterEach` com `vi.unstubAllGlobals()`, senão um teste vaza o dublê para o próximo.
- Passo 5: `redirect()` dentro de `try/catch` vira página `200` com erro; a verificação fica em `getSessionUser`, que já captura as exceções, e o `redirect` fica fora.
- Passo 5: sem `force-dynamic` e com `cookies()` síncrono, o Next pode pré-renderizar `/` no build e o redirecionamento deixa de ser `3xx` real.
- Entre os passos 1 e 2 a imagem Docker não constrói (o `Dockerfile` ainda copia `app.py`); nenhuma linha `[1]` usa Docker.
- Passo 6: sem `method="post"`, o envio antes da hidratação iria por `GET` com a senha na query string; por isso o atributo é exigido e conferido no código e no HTML.
- Passo 6: `router.push('/')` usaria o cache do roteador cliente com o redirecionamento antigo de `/`; por isso `window.location.assign`.
- O teste de ponta a ponta com a `api` (critérios 8, 9 e 11 da spec) roda no `integrate` do gate, não aqui.

## Prova
```validate
[1] test ! -e app.py && test ! -e tests && test -d src/app && test -f tsconfig.json && test -f next.config.ts && grep -q '"next": "16.5.1"' package.json
[1] node -e 'const p=require("./package.json"); const v={...p.dependencies,...p.devDependencies}; process.exit(p.engines.node===">=24" && p.scripts.build==="next build" && p.scripts.start==="node .next/standalone/server.js" && p.scripts.test==="vitest run" && !p.scripts.lint && Object.values(v).every((x)=>/^\d/.test(x)) ? 0 : 1)'
[1] git check-ignore -q node_modules/x && git check-ignore -q .next/x && git check-ignore -q .env && test ! -e public
[1] npm ci --no-audit --no-fund && npm run build && test -f .next/standalone/server.js && npm test
[1] bash -c 'set -e; before=$(sha256sum tsconfig.json); npm run build; test "$before" = "$(sha256sum tsconfig.json)"'
[1] npx vitest run src/app/health/route.test.ts
[1] grep -q actions/setup-node .github/workflows/checks.yml && grep -q "node-version: '24'" .github/workflows/checks.yml && grep -q 'npm ci' .github/workflows/checks.yml && grep -q 'npm run build' .github/workflows/checks.yml && grep -q 'npm test' .github/workflows/checks.yml && grep -q 'docker compose config -q' .github/workflows/checks.yml && ! grep -qi python .github/workflows/checks.yml
[2] docker compose config -q && ! grep -nE 'container_name|depends_on' compose.yaml && grep -q 'node:24-alpine' Dockerfile && grep -q standalone Dockerfile && grep -q 'USER node' Dockerfile
[2] bash -c 'trap "docker compose -p web-plan-check-2 down -v" EXIT; set -e; WEB_PORT=3912 docker compose -p web-plan-check-2 up -d --build --wait; test "$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3912/health)" = 200; test "$(docker compose -p web-plan-check-2 exec -T web id -u)" != 0; docker compose -p web-plan-check-2 ps web | grep -q healthy'
[3] npx vitest run src/lib/api.test.ts src/app/api/auth/register/route.test.ts
[3] ! grep -rn NEXT_PUBLIC_ src/ && test "$(grep -rln API_INTERNAL_URL src/ | grep -v '[.]test[.]ts$')" = src/lib/api.ts
[4] npx vitest run src/app/api/auth/login/route.test.ts
[5] npx vitest run src/lib/session.test.ts
[5] test ! -e src/app/loading.tsx && ! grep -nE 'cacheComponents|ppr' next.config.ts && ! grep -n 'use client' src/app/page.tsx && grep -q 'await cookies()' src/app/page.tsx
[5] bash -c 'trap "docker compose -p web-plan-check-5 down -v" EXIT; set -e; WEB_PORT=3915 docker compose -p web-plan-check-5 up -d --build --wait; curl -s -o /dev/null -w "%{http_code} %{redirect_url}" http://127.0.0.1:3915/ | grep -Eq "^30[12378] [^ ]*/login$"; curl -s -o /dev/null -w "%{http_code} %{redirect_url}" -H "Cookie: session=invalid-session-value" http://127.0.0.1:3915/ | grep -Eq "^30[12378] [^ ]*/login$"; r=$(curl -s -i -X POST -H "Content-Type: application/json" -d "{\"email\":\"ana@ex.com\",\"password\":\"segredo123\"}" http://127.0.0.1:3915/api/auth/login); echo "$r" | grep -q "^HTTP/1.1 502"; echo "$r" | grep -q "\"statusCode\":502"; if echo "$r" | grep -qi "^set-cookie: session"; then exit 1; fi; if echo "$r" | grep -q segredo123; then exit 1; fi'
[6] npx vitest run src/lib/error-message.test.ts
[6] bash -c 'set -e; f="src/app/login/login-form.tsx src/app/register/register-form.tsx src/app/login/page.tsx src/app/register/page.tsx"; for x in $f; do test -f $x; done; grep -qE "lib/(api|session)" $f && exit 1; for x in src/app/login/login-form.tsx src/app/register/register-form.tsx; do grep -qi "method=\"post\"" $x; done'
[6] bash -c 'trap "docker compose -p web-plan-check-6 down -v" EXIT; set -e; WEB_PORT=3916 docker compose -p web-plan-check-6 up -d --build --wait; for p in login register; do test "$(curl -s -o /dev/null -w "%{http_code}" http://127.0.0.1:3916/$p)" = 200; h=$(curl -s http://127.0.0.1:3916/$p); for s in "<form" "method=\"post\"" "type=\"email\"" "type=\"password\"" "<label"; do echo "$h" | grep -qi "$s"; done; done; curl -s http://127.0.0.1:3916/login | grep -qi "autocomplete=\"current-password\""; curl -s http://127.0.0.1:3916/login | grep -q "href=\"/register\""; curl -s http://127.0.0.1:3916/register | grep -qi "autocomplete=\"new-password\""; curl -s http://127.0.0.1:3916/register | grep -q "name=\"name\""; curl -s http://127.0.0.1:3916/register | grep -q "href=\"/login\""'
[7] grep -q Next.js README.md && grep -q API_INTERNAL_URL README.md && grep -q /login README.md && grep -q /register README.md && grep -q /api/auth/login README.md && grep -q session README.md && grep -q 'docker compose up -d --build --wait' README.md && ! grep -qE '/items|app[.]py' README.md
bash -c 'set -e; before=$(git status --porcelain); npm ci --no-audit --no-fund; npm run build; npm test; docker compose config -q; test "$before" = "$(git status --porcelain)"'
```
Como cada requisito é provado:
- R1: primeira linha `[1]` (Python removido, `src/app`, `tsconfig.json`, `next.config.ts`, dependência `next`) e a terceira (sem `public/`); a segunda confere que não há script `lint`.
- R2: segunda linha `[1]` (scripts, `engines.node`, versões fixas), a quarta (`npm ci`, `build`, `test` sem a `api`) e a quinta (o build não reescreve `tsconfig.json`); a linha final confere, comparando `git status --porcelain` antes e depois, que instalação, build e testes não alteram arquivo versionado.
- R3: terceira linha `[1]` (`.gitignore`) e o build da imagem nas linhas Docker `[2]`, `[5]` e `[6]` com o `.dockerignore` restrito.
- R4: segunda linha `[3]` (sem `NEXT_PUBLIC_`, `API_INTERNAL_URL` só em `src/lib/api.ts`), `src/lib/api.test.ts` (padrão `http://api:3000`, leitura em tempo de execução) e a segunda linha `[6]` (telas sem import do cliente da `api`).
- R5: `src/app/api/auth/register/route.test.ts` na primeira linha `[3]`.
- R6: `src/app/api/auth/login/route.test.ts` na linha `[4]`.
- R7: casos de JSON inválido e `api` inalcançável nas linhas `[3]` e `[4]`; a linha Docker `[5]` confere `502` sem cookie e sem a senha com a `api` ausente.
- R8: `src/lib/session.test.ts` e a segunda linha `[5]` (sem `loading.tsx`, sem `cacheComponents`, página de servidor com `await cookies()`); a linha Docker `[5]` confere o `3xx` para `/login` sem cookie e com cookie inválido.
- R9, R10 e R11: linha Docker `[6]` (`200`, `<form`, `method="post"`, `<label`, tipos, `autocomplete`, campo `name`, links cruzados) e `src/lib/error-message.test.ts`; o fluxo no navegador com a `api` fica para o `integrate` do gate.
- R12: `src/app/health/route.test.ts` (linha `[1]` com `npx vitest`) e o `/health` com `200` e container `healthy` na linha Docker `[2]`.
- R13: as linhas `vitest` dos passos 3, 4 e 5 cobrem cada caso listado; a linha final roda a suíte inteira.
- R14: primeira e segunda linhas `[2]` (`node:24-alpine`, standalone, `USER node`, `id -u` diferente de `0`).
- R15: linhas `[2]` (sem `container_name` e `depends_on`, `docker compose config -q`, subida só do `web` até `healthy`).
- R16: última linha `[1]` sobre `.github/workflows/checks.yml`.
- R17: linha `[7]` sobre `README.md`.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | Revisão: `method="post"` nos formulários de login e cadastro, conferido no código e no HTML pela Prova `[6]`; a linha estática `[6]` exige que os quatro arquivos existam; risco do Docker entre os passos 1 e 2. |

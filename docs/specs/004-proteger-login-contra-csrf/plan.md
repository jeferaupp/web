# Plan: login e cadastro só com JSON (415) e cookie session com Secure
De: `refine.md`, `spec.md` e o contrato da feature `web#3` (`feature-spec.md` do job).
Alvo: `web` (jeferaupp/web), branch `factory/web-7-proteger-login-contra-csrf`.

Ambiente assumido: Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Rode `npm ci --no-audit --no-fund` uma vez antes do primeiro passo. Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Não mexer em `src/app/login/`, `src/app/register/`, `src/app/health/`, `src/lib/api.ts`, `src/lib/session.ts`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `compose.yaml`, `Dockerfile` nem `.github/`. Se `npm run build` reescrever `tsconfig.json`, desfazer com `git checkout -- tsconfig.json`.
- Não acrescentar dependência nem variável de ambiente. Nenhuma opção liga ou desliga o `Secure`.
- Comentários em pt-BR; identificadores em inglês. Descrições de teste (`it`) em pt-BR, no estilo das que já existem nos arquivos.

Nomes fixados por este plano (as linhas de prova procuram esses textos literais):
- Função nova em `src/lib/http.ts`: `export function hasJsonContentType(request: Request): boolean`.
- Constante nova em `src/lib/messages.ts`: `export const UNSUPPORTED_MEDIA_TYPE_MESSAGE = 'Tipo de conteúdo não suportado: envie application/json.'`.
- Cookie do login, exatamente nesta ordem de atributos: `session=` seguido do token codificado com `encodeURIComponent`, depois `; Path=/; HttpOnly; Secure; SameSite=Lax`.

## Arquivos que mudam
- `src/lib/http.ts`
- `src/lib/messages.ts`
- `src/app/api/auth/register/route.ts`
- `src/app/api/auth/register/route.test.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/login/route.test.ts`
- `README.md`

## Ordem do trabalho
- [ ] 1. Criar a checagem de `Content-Type` e o erro `415` em `src/lib/` e aplicá-los ao cadastro, com os testes (R1, R2, R3, R4, R6).
  - `src/lib/messages.ts`: acrescentar `UNSUPPORTED_MEDIA_TYPE_MESSAGE` com o texto fixado acima, depois de `INVALID_BODY_MESSAGE`. As constantes atuais não mudam.
  - `src/lib/http.ts`, `errorResponse`: o tipo do parâmetro `status` passa a ser `400 | 415 | 502`. O campo `error` vem de um mapa fixo por status: `400` para `'Bad Request'`, `415` para `'Unsupported Media Type'`, `502` para `'Bad Gateway'` (por exemplo uma constante `ERROR_NAMES` do tipo `Record<400 | 415 | 502, string>`, não exportada). O formato `{ statusCode, message, error }` e o `Response.json` com `{ status }` não mudam.
  - `src/lib/http.ts`, função nova `hasJsonContentType(request: Request): boolean`, com comentário curto em pt-BR explicando que fecha o login CSRF por `text/plain` ou formulário:
    - lê `request.headers.get('content-type')`; `null` devolve `false`;
    - pega a parte antes do primeiro `;` (o valor inteiro se não houver `;`), tira espaços das pontas, passa para minúsculas e devolve `true` só se o resultado for exatamente `application/json`;
    - não lê o corpo. Exemplos: `application/json`, `application/json; charset=utf-8`, `Application/JSON` dão `true`; `''`, `text/plain`, `text/plain;charset=UTF-8`, `application/x-www-form-urlencoded`, `multipart/form-data; boundary=x`, `application/json-patch+json` dão `false`.
  - `src/app/api/auth/register/route.ts`: importar `hasJsonContentType` de `../../../../lib/http` e `UNSUPPORTED_MEDIA_TYPE_MESSAGE` de `../../../../lib/messages` (nos imports que já existem). A primeira linha do corpo de `POST` passa a ser a checagem: se `hasJsonContentType(request)` for falso, devolver `errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)`. Só depois vem o `readJsonObject(request)` atual. O resto da função não muda.
  - `src/app/api/auth/register/route.test.ts`:
    - O helper `registerRequest(payload: unknown, contentType: string | null = 'application/json'): Request` monta o corpo como hoje (string direta ou `JSON.stringify`). Com `contentType` string, envia o cabeçalho `Content-Type` com esse valor e corpo string. Com `null`, não envia cabeçalho nenhum e passa o corpo como `new TextEncoder().encode(texto)` (corpo `string` faria o `Request` do Node acrescentar `text/plain;charset=UTF-8`). As chamadas atuais, com um argumento só, continuam iguais e mantêm `application/json`.
    - Novo `it.each` sobre `['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data', 'application/json-patch+json', '']` com descrição `'415 para Content-Type %j sem chamar a api'`: `stubApi` com um `201` válido, `POST(registerRequest({ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }, tipo))`, e as asserções: `response.status` igual a `415`; `await response.json()` igual a `{ statusCode: 415, message: UNSUPPORTED_MEDIA_TYPE_MESSAGE, error: 'Unsupported Media Type' }`; `fetchMock` não chamado; `response.headers.getSetCookie()` igual a `[]`.
    - Novo `it('415 sem Content-Type sem chamar a api')`: mesmo corpo de cadastro com `registerRequest(..., null)`; antes do `POST`, `expect(request.headers.get('content-type')).toBeNull()` para garantir que o teste exercita a ausência do cabeçalho; depois as mesmas quatro asserções do caso acima.
    - Novo `it.each` sobre `['application/json; charset=utf-8', 'Application/JSON']` com descrição `'aceita Content-Type %j e devolve 201'`: `stubApi` com o `201` do teste atual de sucesso, e asserções de `response.status` igual a `201`, corpo igual a `{ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }` e `fetchMock` chamado uma vez.
    - Importar `UNSUPPORTED_MEDIA_TYPE_MESSAGE` no import de `../../../../lib/messages` que já existe. Os testes atuais (`201`, `400`, `409`, `502`, JSON inválido, array, filtro de campos) ficam sem mudança.
- [ ] 2. Aplicar a checagem ao login e marcar o cookie `session` como `Secure`, com os testes (R1, R2, R4, R5, R6, R7).
  - `src/app/api/auth/login/route.ts`: mesmos imports e mesma checagem do passo 1, como primeira linha de `POST`, antes de `readJsonObject(request)`.
  - Na montagem do cookie de sucesso, a string passa a ser `session=` mais `encodeURIComponent(apiBody.accessToken)` mais `; Path=/; HttpOnly; Secure; SameSite=Lax`, numa única template string sem condição, sem ler `process.env`, `request.url` nem cabeçalhos para decidir o `Secure`. Atualizar o comentário acima de `POST` para citar o `Secure`.
  - `src/app/api/auth/login/route.test.ts`:
    - O helper `loginRequest(payload: unknown, headers: Record<string, string> | null = { 'Content-Type': 'application/json' }): Request`. Com objeto, envia esses cabeçalhos e corpo string. Com `null`, não envia cabeçalho e passa o corpo como `new TextEncoder().encode(texto)`. As chamadas atuais continuam com um argumento só.
    - No teste `'200 com user, sem accessToken no corpo e com cookie session'`, trocar `expect(cookies[0]).not.toContain('Secure')` por `expect(cookies[0]).toContain('Secure')`; as asserções de `HttpOnly`, `Path=/` e `SameSite=Lax` ficam.
    - Novo `it('mantém Secure com X-Forwarded-Proto: http')`: `stubApi` com o `200` de sucesso; `loginRequest` com cabeçalhos `{ 'Content-Type': 'application/json', 'X-Forwarded-Proto': 'http' }`; asserções de status `200`, um único cookie começando com `session=tok.abc.def` e contendo `Secure`, `HttpOnly`, `Path=/` e `SameSite=Lax`.
    - Novo `it.each` sobre os mesmos cinco tipos recusados do passo 1, descrição `'415 para Content-Type %j sem chamar a api'`: `stubApi` com o `200` de sucesso, `POST(loginRequest({ email: 'ana@ex.com', password: PASSWORD }, { 'Content-Type': tipo }))`, e as mesmas quatro asserções do passo 1 (status `415`, corpo com `UNSUPPORTED_MEDIA_TYPE_MESSAGE` e `'Unsupported Media Type'`, `fetchMock` não chamado, `getSetCookie()` igual a `[]`).
    - Novo `it('415 sem Content-Type sem chamar a api')` com `loginRequest(..., null)`, a asserção de cabeçalho `null` antes do `POST` e as mesmas quatro asserções.
    - Novo `it.each` sobre `['application/json; charset=utf-8', 'Application/JSON']`, descrição `'aceita Content-Type %j e devolve 200'`: `stubApi` com o `200` de sucesso; asserções de status `200`, corpo `{ user: USER }` e um cookie começando com `session=tok.abc.def`.
    - Importar `UNSUPPORTED_MEDIA_TYPE_MESSAGE` no import de mensagens que já existe. Os demais testes atuais (`401`, `400`, filtro de campos, JSON inválido, `502`) ficam sem mudança.
- [ ] 3. Descrever as duas regras no `README.md` (R8).
  - Logo depois da linha que começa com `- Endpoints:`, acrescentar esta linha (texto exato entre as crases duplas):
    `` - Sessão só com JSON: `POST /api/auth/register` e `POST /api/auth/login` só aceitam `Content-Type: application/json` (parâmetros como `; charset=utf-8` e maiúsculas são aceitos) e respondem `415` caso contrário, ou sem o cabeçalho, sem chamar a `api` e sem cookie. ``
  - Substituir a linha inteira que começa com ``- Cookie `session`:`` por esta (texto exato entre as crases duplas):
    `` - Cookie `session`: guarda o token da `api` com `HttpOnly`, `Secure` e `SameSite=Lax`, sempre. No stack local, o acesso considerado é `http://localhost` em Chrome ou Firefox, que guardam cookie `Secure` nesse endereço mesmo por HTTP. ``
  - A frase sobre o stack local (HTTP) não ter `Secure` sai junto com a linha antiga.
  - Nada mais muda no README.

## Riscos
- Passo 1: o `Request` do Node acrescenta `text/plain;charset=UTF-8` a corpo `string` sem cabeçalho; por isso o caso sem `Content-Type` usa `Uint8Array` e confere `headers.get('content-type')` nulo antes do `POST`.
- Passo 1: a checagem tem de vir antes de `readJsonObject`, senão um corpo inválido com tipo errado sairia `400` em vez de `415`; a prova compara as linhas das duas chamadas no arquivo.
- Passo 2: o cookie `Secure` em `http://localhost` depende de o navegador tratar `localhost` como contexto seguro (Chrome e Firefox fazem isso); outros endereços por HTTP ficam fora de escopo.
- Passos 1 e 2: as telas já mandam `Content-Type: application/json`; mexer nelas quebraria o critério 7 da spec, e a prova final confere que não mudaram.
- Os testes de ponta a ponta em `tests/integration/web-3/` do workspace rodam no gate e exigem o mesmo texto de `error` (`Unsupported Media Type`) e o `Secure` mesmo com `X-Forwarded-Proto: http`.

## Prova
```validate
[1] grep -qF 'export const UNSUPPORTED_MEDIA_TYPE_MESSAGE' src/lib/messages.ts
[1] npm ci --no-audit --no-fund && grep -qF 'UNSUPPORTED_MEDIA_TYPE_MESSAGE' src/app/api/auth/register/route.ts
[1] grep -qF "'Unsupported Media Type'" src/lib/http.ts && grep -qE 'status: 400 \| 415 \| 502' src/lib/http.ts
[1] grep -qE '^export function hasJsonContentType\(request: Request\): boolean' src/lib/http.ts
[1] grep -qF 'hasJsonContentType(request)' src/app/api/auth/register/route.ts && test "$(grep -n 'hasJsonContentType(request)' src/app/api/auth/register/route.ts | cut -d: -f1)" -lt "$(grep -n 'readJsonObject(request)' src/app/api/auth/register/route.ts | cut -d: -f1)"
[1] grep -qF 'UNSUPPORTED_MEDIA_TYPE_MESSAGE' src/app/api/auth/register/route.test.ts && grep -qF "'text/plain'" src/app/api/auth/register/route.test.ts && grep -qF "'application/x-www-form-urlencoded'" src/app/api/auth/register/route.test.ts && grep -qF "'multipart/form-data'" src/app/api/auth/register/route.test.ts && grep -qF 'TextEncoder' src/app/api/auth/register/route.test.ts
[1] grep -qiF 'charset=utf-8' src/app/api/auth/register/route.test.ts && grep -qF "'Application/JSON'" src/app/api/auth/register/route.test.ts && grep -qF 'UNSUPPORTED_MEDIA_TYPE_MESSAGE' src/app/api/auth/register/route.test.ts && npx vitest run src/app/api/auth/register
[2] grep -qF 'hasJsonContentType(request)' src/app/api/auth/login/route.ts && test "$(grep -n 'hasJsonContentType(request)' src/app/api/auth/login/route.ts | cut -d: -f1)" -lt "$(grep -n 'readJsonObject(request)' src/app/api/auth/login/route.ts | cut -d: -f1)"
[2] grep -qF '; Path=/; HttpOnly; Secure; SameSite=Lax' src/app/api/auth/login/route.ts && ! grep -qiE 'process\.env|x-forwarded-proto' src/app/api/auth/login/route.ts
[2] grep -qF "toContain('Secure')" src/app/api/auth/login/route.test.ts && ! grep -qF "not.toContain('Secure')" src/app/api/auth/login/route.test.ts && grep -qF 'X-Forwarded-Proto' src/app/api/auth/login/route.test.ts
[2] grep -qF 'UNSUPPORTED_MEDIA_TYPE_MESSAGE' src/app/api/auth/login/route.test.ts && grep -qF "'text/plain'" src/app/api/auth/login/route.test.ts && grep -qF "'application/x-www-form-urlencoded'" src/app/api/auth/login/route.test.ts && grep -qF "'multipart/form-data'" src/app/api/auth/login/route.test.ts && grep -qF 'TextEncoder' src/app/api/auth/login/route.test.ts
[2] grep -qiF 'charset=utf-8' src/app/api/auth/login/route.test.ts && grep -qF "'Application/JSON'" src/app/api/auth/login/route.test.ts && grep -qF 'X-Forwarded-Proto' src/app/api/auth/login/route.test.ts && npx vitest run src/app/api/auth/login
[3] grep -qF '415' README.md && grep -qF 'Content-Type: application/json' README.md && grep -qF '`Secure`' README.md
[3] grep -qE 'localhost.*(Chrome|Firefox)' README.md && ! grep -qiE 'não tem .Secure.' README.md
npm ci --no-audit --no-fund
grep -qF "'Content-Type': 'application/json'" src/app/login/login-form.tsx && grep -qF "'Content-Type': 'application/json'" src/app/register/register-form.tsx
git diff --quiet origin/main -- src/app/login src/app/register src/app/health
npm test
npm run build
docker compose config -q
```
R1 é provado pelas linhas `[1]` que exigem `hasJsonContentType` exportada em `src/lib/http.ts` e chamada antes de `readJsonObject` no cadastro, pela linha `[2]` equivalente no login, e pelos casos aceitos (`charset=utf-8`, `Application/JSON`) e recusados rodados por `npx vitest run` nas duas rotas. R2 pelos `it.each` de recusa e pelos casos sem `Content-Type` (status, corpo, `fetch` não chamado, `getSetCookie()` vazio) nas linhas `[1]` e `[2]` com `npx vitest run`. R3 pelas linhas `[1]` sobre `errorResponse` com `415` e `'Unsupported Media Type'` e sobre a constante em `src/lib/messages.ts`. R4 pelos testes atuais de `201`, `200`, `400`, `401`, `409` e `502` mantidos e rodados por `npx vitest run` e `npm test`, e pelas linhas finais que conferem as telas com `application/json` e sem mudança. R5 pela linha `[2]` do cookie com `Secure` sem `process.env` nem `x-forwarded-proto` na rota. R6 pelas linhas `[1]` e `[2]` que procuram os tipos e a constante nos testes e rodam cada arquivo. R7 pela linha `[2]` que exige `toContain('Secure')`, proíbe `not.toContain('Secure')` e procura `X-Forwarded-Proto`. R8 pelas linhas `[3]`. O build (tipos do `errorResponse`) e o `docker compose config -q` fecham como no CI.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | `npm ci` nas linhas de prova antes do `vitest`; checagem de condição do `Secure` sem diferenciar maiúsculas. |

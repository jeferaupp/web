STATUS: READY
AREAS: src/lib/http.ts,src/lib/messages.ts,src/app/api/auth/login/route.ts,src/app/api/auth/login/route.test.ts,src/app/api/auth/register/route.ts,src/app/api/auth/register/route.test.ts,README.md

# Login e cadastro só com JSON (415) e cookie session com Secure

> Issue #7: Proteger login contra CSRF e marcar o cookie de sessao como Secure (web)

## Resumo
- `POST /api/auth/login` e `POST /api/auth/register` passam a recusar com `415` qualquer requisição cujo `Content-Type` não seja `application/json`, inclusive sem o cabeçalho. Isso fecha o login CSRF por corpo `text/plain` ou formulário.
- A checagem vem antes da leitura do corpo: a recusa não chama a `api` e não envia cookie.
- O cookie `session` do login passa a sair sempre com `Secure`, além de `HttpOnly`, `Path=/` e `SameSite=Lax`.
- Os testes Vitest das duas rotas cobrem a recusa e passam a exigir `Secure`, e o `README.md` descreve as duas regras.
- Implementa a parte do `web` do contrato da feature `web#3` (`docs/specs/002-contrato-proteger-login-contra/spec.md` no workspace).

## Contexto
- Contrato da feature: `docs/specs/002-contrato-proteger-login-contra/spec.md` do workspace (cópia em `feature-spec.md` do job). As seções "Aceitação por `Content-Type`" e "Cookie `session`" são as regras que este repo produz. Os testes de ponta a ponta em `tests/integration/web-3/` do workspace rodam no gate deste job e cobrem esse contrato (status, corpo do erro, ausência de cookie, `Secure` mesmo com `X-Forwarded-Proto: http`, `GET /` com o cookie). A seção `## Contratos` de `docs/architecture.md` do workspace já foi atualizada pelo job do contrato.
- `src/app/api/auth/login/route.ts`: `POST` chama `readJsonObject(request)` (400 se o corpo não for objeto JSON), chama a `api` em `/auth/login` via `callApi` e, no sucesso, monta o cookie `session=<token>; Path=/; HttpOnly; SameSite=Lax`, sem `Secure`. Hoje não olha o `Content-Type`.
- `src/app/api/auth/register/route.ts`: mesmo fluxo para `/auth/register`, sem cookie. Também não olha o `Content-Type`.
- `src/lib/http.ts`: `errorResponse(status: 400 | 502, message)` monta o erro no formato `{ statusCode, message, error }` (`error` é `Bad Request` ou `Bad Gateway`); `readJsonObject` lê o corpo com `request.text()` e `JSON.parse`; `pick` filtra campos. É o lugar das funções HTTP comuns às duas rotas.
- `src/lib/messages.ts`: constantes de mensagens em pt-BR usadas nas respostas (`INVALID_BODY_MESSAGE`, `API_UNAVAILABLE_MESSAGE`). Os testes importam essas constantes.
- `src/app/api/auth/login/route.test.ts` e `src/app/api/auth/register/route.test.ts`: testes Vitest com helpers `loginRequest`/`registerRequest` (sempre `Content-Type: application/json`), `stubApi` (mock de `fetch` via `vi.stubGlobal`) e verificações de `response.headers.getSetCookie()`. O teste de sucesso do login hoje exige `not.toContain('Secure')`.
- Detalhe do `Request` do Node (undici): com corpo `string` e sem cabeçalho, ele acrescenta `Content-Type: text/plain;charset=UTF-8`. Para testar "sem `Content-Type`", o teste usa corpo `Uint8Array` (ex.: `new TextEncoder().encode(json)`), que não recebe tipo automático, ou remove o cabeçalho com `request.headers.delete('content-type')`.
- As telas (`src/app/login/login-form.tsx`, `src/app/register/register-form.tsx`) já enviam `Content-Type: application/json`, então continuam funcionando sem mudança.
- `README.md` diz hoje: "Cookie `session`: guarda o token da `api` com `HttpOnly` e `SameSite=Lax`. No stack local (HTTP) não tem `Secure`." e não menciona `Content-Type`.
- O repo não tem `AGENTS.md` nem `CLAUDE.md`.

## Requisitos
- R1: `POST /api/auth/login` e `POST /api/auth/register` aceitam a requisição só quando o tipo de mídia do `Content-Type` (a parte antes do primeiro `;`, sem espaços nas pontas) é `application/json`, comparado sem diferenciar maiúsculas. Parâmetros (ex.: `; charset=utf-8`) são aceitos. A regra fica numa função única em `src/lib/http.ts`, usada pelas duas rotas.
- R2: Com qualquer outro tipo (ex.: `text/plain`, `application/x-www-form-urlencoded`, `multipart/form-data`, `application/json-patch+json`) ou com o cabeçalho ausente ou vazio, as duas rotas respondem `415` com corpo `{"statusCode": 415, "message": <string não vazia>, "error": "Unsupported Media Type"}`, antes de ler o corpo, sem chamar a `api` e sem `Set-Cookie`.
- R3: O `415` reaproveita `errorResponse` de `src/lib/http.ts` (estendido para aceitar `415` com `error` `"Unsupported Media Type"`), e a mensagem em pt-BR fica numa constante nova em `src/lib/messages.ts`.
- R4: Com `Content-Type` aceito, os status e corpos atuais das duas rotas não mudam (register `201`, `400`, `409`, `502`; login `200`, `400`, `401`, `502`).
- R5: O login com sucesso envia `Set-Cookie` do `session` com `HttpOnly`, `Secure`, `Path=/` e `SameSite=Lax`, sempre: o `Secure` não depende de variável de ambiente, do protocolo da requisição nem de cabeçalhos como `X-Forwarded-Proto`.
- R6: `src/app/api/auth/login/route.test.ts` e `src/app/api/auth/register/route.test.ts` cobrem, em cada rota: recusa `415` com corpo JSON válido para `text/plain`, `application/x-www-form-urlencoded` e `multipart/form-data` e para requisição sem `Content-Type`, verificando status, corpo do erro (com a constante de mensagem), `fetch` não chamado e nenhum `Set-Cookie`; aceitação de `application/json; charset=utf-8` e `Application/JSON` (status de sucesso da rota).
- R7: O teste de sucesso do login passa a exigir `Secure` no cookie (no lugar de `not.toContain('Secure')`), junto de `HttpOnly`, `Path=/` e `SameSite=Lax`, e um teste confirma `Secure` numa requisição com `X-Forwarded-Proto: http`.
- R8: `README.md` descreve que os dois endpoints de sessão só aceitam `Content-Type: application/json` e respondem `415` caso contrário, e que o cookie `session` sai com `HttpOnly`, `Secure` e `SameSite=Lax`; remove a frase de que o stack local não usa `Secure` e diz que o acesso local considerado é `http://localhost` em Chrome ou Firefox, que guardam cookie `Secure` nesse endereço.

## Critérios de aceite
1. (R1, R2, R6) Os testes das duas rotas mostram, para `text/plain`, `application/x-www-form-urlencoded`, `multipart/form-data` e sem `Content-Type`, a asserção de status `415`, corpo `{ statusCode: 415, message: <constante>, error: 'Unsupported Media Type' }`, `fetch` não chamado e `getSetCookie()` vazio.
2. (R1, R6) Nos mesmos arquivos, `grep -n -i "charset=utf-8" src/app/api/auth/*/route.test.ts` e `grep -n "Application/JSON" src/app/api/auth/*/route.test.ts` encontram os casos aceitos, com asserção de `201` no register e `200` no login.
3. (R1, R3) `grep -n "415" src/lib/http.ts` e `grep -n "Unsupported Media Type" src/lib/http.ts` encontram a extensão de `errorResponse`; `src/lib/http.ts` exporta a função de checagem do `Content-Type` e as duas rotas a chamam antes de `readJsonObject` (leitura de `route.ts`).
4. (R4) Os testes atuais de `201`, `200`, `400`, `401`, `409` e `502` das duas rotas continuam presentes e passando em `npm test`.
5. (R5, R7) `grep -n "Secure" src/app/api/auth/login/route.ts` encontra o atributo no cookie, sem condição em volta (leitura); `grep -n "Secure" src/app/api/auth/login/route.test.ts` encontra a asserção positiva e `grep -n "not.toContain('Secure')" src/app/api/auth/login/route.test.ts` não encontra nada; `grep -n "X-Forwarded-Proto" src/app/api/auth/login/route.test.ts` encontra o caso extra.
6. (R8) `grep -n "415" README.md`, `grep -n "application/json" README.md` e `grep -n "Secure" README.md` encontram a regra nova; `grep -n -i "não tem .Secure." README.md` não encontra nada; `grep -n "localhost" README.md` encontra a menção a Chrome ou Firefox.
7. (R4) `grep -n "'Content-Type': 'application/json'" src/app/login/login-form.tsx src/app/register/register-form.tsx` encontra o cabeçalho nas duas telas, e `git diff --stat origin/main -- src/app/login src/app/register` não lista nada (telas sem mudança).

## Fora de escopo
- Mudanças na `api` e em `docs/architecture.md` ou `tests/integration/` do workspace (feitas pelo job do contrato).
- Limite de tentativas; token anti-CSRF; checagem de `Origin` ou `Sec-Fetch-Site`.
- HTTPS e publicação em produção; acesso por HTTP em endereço que não seja local, ou em navegador que recuse cookie `Secure` sem HTTPS.
- Checar `Content-Type` em outras rotas (`GET /health`) ou mudar as telas de login e cadastro.
- Variável de ambiente ou opção para desligar o `Secure`.

## Premissas
- A função de checagem fica em `src/lib/http.ts` e o `415` sai por `errorResponse`: é onde já ficam as funções HTTP comuns às rotas, e mantém um único formato de erro.
- Sufixos `+json` (ex.: `application/json-patch+json`) são recusados: o contrato da feature pede só `application/json`.
- Os testes do `web` ficam nos arquivos de teste das rotas, sem arquivo novo para `http.ts`: as rotas exercitam a função por inteiro e o contrato é observado nelas.
- O `502` continua coberto só pelos testes Vitest: o contrato da feature o deixa fora dos testes de ponta a ponta.
- O texto da mensagem do `415` é livre (pt-BR, não vazio), seguindo o estilo de `INVALID_BODY_MESSAGE`, por exemplo "Tipo de conteúdo não suportado: envie application/json.".

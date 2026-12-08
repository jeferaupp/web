STATUS: READY
AREAS: src/app/api/auth/logout/route.ts,src/app/api/auth/logout/route.test.ts,src/app/logout-button.tsx,src/app/page.tsx,src/lib/messages.ts,README.md

# Logout: POST /api/auth/logout e botão "Sair" na área protegida

> Issue #8: Adicionar fluxo de logout (web)

## Resumo
- Cria `POST /api/auth/logout`: só aceita `Content-Type` `application/json`, responde `204` sem corpo e expira o cookie `session` com os mesmos atributos do login, sem chamar a `api`.
- Fora de `application/json` (ou sem o cabeçalho) responde `415` no formato de erro do contrato e não mexe no cookie, para que outro site não force o logout.
- A área protegida `/` ganha o botão "Sair", que chama o endpoint e leva a `/login`; se falhar, mostra erro e deixa tentar de novo.
- Testes Vitest da rota nova e `README.md` atualizado.
- Implementa a parte do `web` do contrato da feature `web#4` (`docs/specs/004-contrato-adicionar-fluxo-de/spec.md` no workspace).

## Contexto
- Contrato da feature: `docs/specs/004-contrato-adicionar-fluxo-de/spec.md` do workspace (cópia em `feature-spec.md` do job). As subseções "`POST /api/auth/logout`" e "Área protegida `GET /`" são o que este repo produz. Os testes de ponta a ponta em `tests/integration/web-4/` do workspace rodam no gate deste job: verificam `204`, a expiração do cookie comparada com o `Set-Cookie` do login, os `Content-Type` aceitos e recusados, `GET /api/auth/logout` sem efeito, o texto `Sair` no HTML de `GET /` e a regressão de cadastro/login. A seção `## Contratos` de `docs/architecture.md` é do workspace e já é tratada pelo job do contrato; não há nada a mudar nela aqui.
- A feature `web#3` já está no `main` deste repo (`docs/specs/004-proteger-login-contra-csrf/`): o login grava `session=<token>; Path=/; HttpOnly; Secure; SameSite=Lax` em `src/app/api/auth/login/route.ts` e recusa `Content-Type` não JSON com `415`.
- `src/lib/http.ts`: `hasJsonContentType(request)` aplica a regra de `Content-Type` (tipo antes do primeiro `;`, sem espaços, sem diferenciar maiúsculas, igual a `application/json`; cabeçalho ausente é recusa) e `errorResponse(415, message)` monta `{ statusCode: 415, message, error: 'Unsupported Media Type' }`. São reutilizados no logout.
- `src/lib/messages.ts`: mensagens em pt-BR (`UNSUPPORTED_MEDIA_TYPE_MESSAGE`, `NETWORK_ERROR_MESSAGE` etc.), importadas pelas rotas, formulários e testes.
- `src/lib/session.ts`: `SESSION_COOKIE = 'session'` e `getSessionUser(token)`, que valida o token com `GET /auth/me` da `api`.
- `src/app/page.tsx`: área protegida, componente de servidor com `dynamic = 'force-dynamic'`; lê o cookie a cada requisição e chama `redirect('/login')` sem sessão. Hoje mostra só "Área protegida" e "Olá, {user.name}". Por ser verificada a cada requisição, depois do logout uma recarga de `/` (inclusive após "voltar") já redireciona para `/login`.
- `src/app/login/login-form.tsx`: padrão de componente cliente a seguir: `fetch` com `Content-Type: application/json`, estado `pending` que desabilita o botão, erro em `<div role="alert">` com as classes vermelhas, navegação por `window.location.assign(...)` (carga completa, sem cache do roteador cliente), classes Tailwind do botão escuro com `focus-visible:outline`.
- `src/app/api/auth/login/route.test.ts`: padrão dos testes de rota (Vitest, ambiente `node`, `new Request(...)`, `vi.stubGlobal('fetch', ...)`, `response.headers.getSetCookie()`, montagem de requisição sem `Content-Type` com corpo `Uint8Array`). `vitest.config.ts` inclui só `src/**/*.test.ts`, sem ambiente de DOM: componentes React não têm teste automatizado no repo.
- Em Next.js (App Router), um `route.ts` que exporta só `POST` responde `405` a `GET` sem executar código da rota.
- Não há `AGENTS.md` nem `CLAUDE.md` neste repo; o `README.md` lista páginas, endpoints e regras de sessão.

## Requisitos
- R1: Existe `src/app/api/auth/logout/route.ts` exportando apenas `POST`. Quando `hasJsonContentType(request)` é falso (outro tipo, cabeçalho vazio ou ausente), responde `errorResponse(415, UNSUPPORTED_MEDIA_TYPE_MESSAGE)` sem `Set-Cookie`.
- R2: Com `Content-Type` aceito, `POST /api/auth/logout` responde `204` sem corpo, com um único `Set-Cookie` igual a `session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`, independente de haver cookie `session`, de seu valor ser válido, inválido ou expirado, e do conteúdo do corpo (o corpo não é lido). O nome do cookie vem de `SESSION_COOKIE` de `src/lib/session.ts`.
- R3: A rota de logout não chama a `api` (nem `fetch`, nem `callApi`, nem `getSessionUser`) e não devolve `accessToken` nem dados do usuário.
- R4: Existe o componente cliente `src/app/logout-button.tsx` com um `<button type="button">` nativo de texto "Sair" (enquanto a requisição está em curso, "Saindo" e desabilitado). Ao ser acionado, faz `fetch('/api/auth/logout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })`; com status `204`, chama `window.location.assign('/login')`.
- R5: Se o `fetch` do logout lançar erro ou a resposta não for `204`, o componente continua em `/`, reabilita o botão e mostra a mensagem `LOGOUT_ERROR_MESSAGE` (nova constante em `src/lib/messages.ts`, texto "Não foi possível sair. Tente novamente.") em `<div role="alert">` no mesmo estilo de `login-form.tsx`. Uma nova tentativa limpa o erro antes de chamar o endpoint.
- R6: `src/app/page.tsx` renderiza `LogoutButton` abaixo de "Olá, {user.name}" apenas com sessão válida; sem sessão, continua chamando `redirect('/login')` como hoje. O HTML de `GET /` com sessão válida contém o texto `Sair`.
- R7: O botão segue o estilo do botão de `login-form.tsx` (fundo escuro, `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`, `disabled:cursor-not-allowed disabled:opacity-60`), para ficar visível no foco do teclado.
- R8: Existe `src/app/api/auth/logout/route.test.ts` cobrindo: `204` com cookie `session` válido, sem cookie e com valor inválido; corpo vazio e corpo `{}`; `application/json; charset=utf-8` e `Application/JSON` aceitos; `Set-Cookie` com valor vazio e `Max-Age=0`; `fetch` global não chamado (com um stub que rejeita, simulando a `api` fora do ar); corpo da resposta vazio, sem `accessToken`; `415` com corpo `{ statusCode: 415, message: UNSUPPORTED_MEDIA_TYPE_MESSAGE, error: 'Unsupported Media Type' }` e sem `Set-Cookie` para `text/plain`, `application/x-www-form-urlencoded`, `multipart/form-data`, `''` e requisição sem `Content-Type`; e que o módulo da rota não exporta `GET`.
- R9: O teste de paridade em `route.test.ts` do logout chama o `POST` de `src/app/api/auth/login/route.ts` (com `fetch` simulado devolvendo login válido) e o `POST` do logout, e verifica que `Path`, `HttpOnly`, `SameSite` e `Secure` dos dois `Set-Cookie` são iguais.
- R10: `src/app/api/auth/login/route.ts` e `src/app/api/auth/register/route.ts` não mudam.
- R11: O `README.md` lista `POST /api/auth/logout` entre os endpoints e descreve: só `Content-Type: application/json` (mesma regra e mesmo `415` de login e cadastro), `204` com `Set-Cookie` que expira `session` com os mesmos atributos do login, funciona sem cookie ou com cookie inválido e sem chamar a `api`, `GET` não encerra a sessão, e o token continua válido na `api` até expirar (1 hora). A descrição de `/` cita o botão "Sair".

## Critérios de aceite
1. (R1, R2, R3, R8) `npx vitest run src/app/api/auth/logout` passa, e a leitura de `route.test.ts` mostra cada caso listado em R8.
2. (R1) `grep -n "export" src/app/api/auth/logout/route.ts` mostra apenas `POST`; com o app rodando só com o `compose.yaml` deste repo (`docker compose up -d --build --wait`, porta 3001, sem a `api`), `curl -si -X GET http://localhost:3001/api/auth/logout -H 'Cookie: session=x'` não traz `Set-Cookie: session=`.
3. (R2, R3) Com o app rodando como no critério 2 (sem a `api`), `curl -si -X POST http://localhost:3001/api/auth/logout -H 'Content-Type: application/json'` responde `204`, sem corpo, com `Set-Cookie: session=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`; o mesmo com `-H 'Cookie: session=invalid-token'`.
4. (R1) Com o app rodando como no critério 2, `curl -si -X POST http://localhost:3001/api/auth/logout -H 'Content-Type: text/plain' -d '{}'` responde `415` com `{"statusCode":415,"message":...,"error":"Unsupported Media Type"}` e sem `Set-Cookie`.
5. (R9) A leitura de `src/app/api/auth/logout/route.test.ts` mostra o teste que compara `Path`, `HttpOnly`, `SameSite` e `Secure` do `Set-Cookie` do login com o do logout, e ele passa em `npm test`.
6. (R4, R6, R7) Com o stack do workspace no ar e uma sessão válida, `http://localhost:3001/` mostra "Olá, <nome>" e o botão "Sair"; com `Tab` o botão recebe foco visível e `Enter` ou espaço o aciona; a pessoa vai para `/login`, o cookie `session` some das ferramentas do navegador, e voltar com o botão do navegador e recarregar `/` leva de novo a `/login`. A leitura de `src/app/logout-button.tsx` mostra o `fetch` descrito em R4 e o `window.location.assign('/login')` só com `204`.
7. (R5) A leitura de `src/app/logout-button.tsx` mostra que, em erro de rede ou status diferente de `204`, o botão é reabilitado e `LOGOUT_ERROR_MESSAGE` aparece em `role="alert"`; no navegador, com a aba de rede em modo offline, acionar "Sair" mantém a pessoa em `/` com a mensagem, e voltar a ficar online e acionar de novo faz o logout.
8. (R6) `curl -s http://localhost:3001/ -H 'Cookie: session=<token válido>'` devolve HTML com `Sair`; `curl -si http://localhost:3001/` sem cookie devolve redirecionamento para `/login`.
9. (R10) `git diff origin/main --stat -- src/app/api/auth/login src/app/api/auth/register` não lista nenhum arquivo.
10. (R11) `grep -n "api/auth/logout" README.md` encontra o endpoint, e o trecho cita `415`, `204`, a expiração do cookie com os atributos do login, que não chama a `api`, que `GET` não encerra a sessão e que o token continua válido na `api` até expirar; `grep -n "Sair" README.md` encontra o botão.

## Fora de escopo
- Revogar ou invalidar o token na `api`; encerrar sessões em outros navegadores; mudar a validade do token; logout por inatividade.
- Mudanças em `POST /api/auth/login`, `POST /api/auth/register` e no atributo `Secure` do cookie.
- Mudanças na `api`.
- `docs/architecture.md` e `tests/integration/web-4/` (repo do workspace, job do contrato).
- Teste automatizado de componente React (o repo não tem ambiente de DOM no Vitest; adicionar um seria dependência nova).
- Extrair os atributos do cookie para uma constante comum entre login e logout (exigiria mexer no login).

## Premissas
- Status de sucesso `204` sem corpo: fixado pelo contrato da feature.
- Expiração por `Max-Age=0`, sem `Expires`: o contrato aceita qualquer das duas formas, e `Max-Age` é suportado pelos navegadores considerados (Chrome e Firefox, como no `README.md`).
- Atributos do cookie de expiração escritos na rota de logout iguais aos do login, sem constante comum: o login está fora de escopo; o teste de paridade (R9) protege contra divergência futura.
- O corpo da requisição não é lido: o contrato diz que é ignorado, e o `Content-Type` já basta contra o logout forçado por outro site.
- `GET` fica com o `405` automático do Next.js, por a rota exportar só `POST`: o contrato não fixa o status e isso não executa código da rota.
- Navegação pós-logout com `window.location.assign('/login')`, como o login faz para `/`: carga completa, sem cache do roteador cliente da página protegida.
- Mensagem única de erro de logout ("Não foi possível sair. Tente novamente.") para erro de rede e resposta sem sucesso: a pessoa só precisa saber que não saiu e pode tentar de novo.
- Botão em componente cliente separado (`src/app/logout-button.tsx`), porque `page.tsx` é componente de servidor e precisa continuar assim para checar a sessão a cada requisição.

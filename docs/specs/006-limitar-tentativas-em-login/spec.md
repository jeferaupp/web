STATUS: READY
AREAS: src/server/*,src/lib/client-ip*,src/lib/api.ts,src/lib/api.test.ts,src/lib/error-message.test.ts,src/app/api/auth/login/route.ts,src/app/api/auth/login/route.test.ts,src/app/api/auth/register/route.ts,src/app/api/auth/register/route.test.ts,Dockerfile,package.json,README.md

# Repasse do IP do usuário à api e do 429 de login e cadastro

> Issue #9: Limitar tentativas em login e cadastro (web)

## Resumo
- O servidor do `web` passa a registrar, em cada requisição recebida, o IP do par TCP num cabeçalho interno, descartando antes qualquer valor desse cabeçalho vindo do cliente.
- `POST /api/auth/login` e `POST /api/auth/register` enviam esse IP à `api` em `X-Forwarded-For` (um único endereço) e nunca usam `X-Forwarded-For`, `X-Real-IP` ou `Forwarded` enviados pelo cliente.
- As duas rotas repassam o `429` da `api` com o mesmo corpo, sem cookie, em vez de convertê-lo em `502`.
- As telas `/login` e `/register` já mostram o `message` de qualquer erro; um teste garante isso para o corpo do `429`.
- Implementa a parte do `web` do contrato `docs/specs/005-contrato-limitar-tentativas-em/spec.md` do workspace (feature `api#3`).

## Contexto
- Contrato da feature (workspace): seções `#### IP do usuário (\`web\` → \`api\`)` e `#### \`web\` (\`POST /api/auth/login\` e \`POST /api/auth/register\`)`. A `api` conta pelo último endereço de `X-Forwarded-For` ou, sem ele, pelo par TCP; os corpos do `429` são fixos por endpoint (`error` `"Too Many Requests"`).
- `src/lib/api.ts`: `callApi(path, { method, json, token })` é o único ponto que chama a `api`. Monta os cabeçalhos do zero (`Accept`, `Content-Type`, `Authorization`), então hoje não repassa nenhum cabeçalho da requisição do navegador, nem IP. Para a `api`, todos os usuários chegam com o IP do container do `web`.
- `src/app/api/auth/login/route.ts`: checa `Content-Type` (`415`, via `hasJsonContentType` de `src/lib/http.ts`), lê o corpo (`readJsonObject`, `400`), chama `callApi('/auth/login', ...)`; `200` válido cria o cookie `session`; `400`/`401` com `isErrorBody` são repassados com `Response.json(apiBody, { status })`; o resto vira `errorResponse(502, API_UNAVAILABLE_MESSAGE)`. Hoje `429` cai no `502`.
- `src/app/api/auth/register/route.ts`: mesmo fluxo, repassa `201`, `400` e `409`; o resto vira `502`.
- `src/app/login/login-form.tsx` e `src/app/register/register-form.tsx`: para qualquer status que não seja o de sucesso, leem o JSON e mostram `errorMessages(body)` (`src/lib/error-message.ts`) no bloco `role="alert"`. Um `429` com `message` string já aparece na tela sem mudança nos formulários.
- Obter o IP do par TCP: o handler de rota do App Router recebe um `Request` sem acesso ao socket. Como diz o contrato, o servidor do Next.js pode manter o `x-forwarded-for` enviado pelo navegador, então esse cabeçalho não é confiável no `web`. Não foi verificado aqui se o Next monta os cabeçalhos do `Request` a partir de `req.headers` ou de `req.rawHeaders` (não há `node_modules` instalado neste checkout). A saída `output: 'standalone'` (`next.config.ts`) gera `.next/standalone/server.js`, executado por `CMD ["node", "server.js"]` no `Dockerfile` e por `npm start` (`node .next/standalone/server.js`). Um módulo carregado com `node --require` antes do `server.js` vê o `IncomingMessage` (com `req.socket.remoteAddress`) antes do Next.
- `Dockerfile`: o estágio de build copia `src/` (permitido em `.dockerignore`); o estágio final copia só `.next/standalone` e `.next/static`, então um arquivo extra usado em runtime precisa de um `COPY --from=build` próprio.
- Testes: Vitest (`vitest.config.ts`, `src/**/*.test.ts`, ambiente `node`). Os testes de rota (`route.test.ts`) usam `stubApi` com `vi.stubGlobal('fetch', ...)` e inspecionam `fetchMock.mock.calls[0][1]` para ver o que foi enviado à `api`; `src/lib/api.test.ts` faz o mesmo para `callApi`. É o padrão a seguir.
- `README.md` descreve endpoints, variáveis e comandos do `web`. O repo não tem `AGENTS.md`.

## Requisitos
- R1: Existe o módulo CommonJS `src/server/client-ip.cjs`, carregado por `node --require` antes do `server.js`. Para toda requisição HTTP recebida pelo processo, antes do Next tratá-la, ele remove o cabeçalho interno `x-web-client-ip` (qualquer caixa) de `req.headers` e de `req.rawHeaders` e, se `req.socket.remoteAddress` for uma string não vazia, grava esse endereço como `x-web-client-ip` nos dois, sem alterar o formato (por exemplo `::ffff:172.18.0.1`). O módulo exporta a função que aplica essa regra a um `req`, para teste.
- R2: Existe `src/lib/client-ip.ts`, que exporta a constante `CLIENT_IP_HEADER` (`'x-web-client-ip'`) e uma função que, dado um `Request`, devolve o valor desse cabeçalho sem espaços nas pontas, ou `null` se ausente ou vazio. Ela nunca lê `X-Forwarded-For`, `X-Real-IP` nem `Forwarded`.
- R3: `callApi` aceita a opção `clientIp?: string`. Quando ela é uma string não vazia, a chamada à `api` leva o cabeçalho `X-Forwarded-For` com exatamente esse valor; sem a opção, não envia `X-Forwarded-For`. Nenhum outro cabeçalho de IP é enviado.
- R4: `POST /api/auth/login` e `POST /api/auth/register` passam a `callApi` o IP obtido pela função de R2 (quando não é `null`). Cabeçalhos `X-Forwarded-For`, `X-Real-IP` e `Forwarded` da requisição recebida não influenciam o que é enviado à `api`.
- R5: Quando a `api` responde `429` com corpo que passa em `isErrorBody`, `POST /api/auth/login` responde `429` com o mesmo corpo, sem `Set-Cookie`. Um `429` sem corpo de erro continua virando `502`.
- R6: O mesmo de R5 vale para `POST /api/auth/register`.
- R7: A checagem de `Content-Type` (`415`) e a de corpo inválido (`400`) continuam antes da chamada à `api`, sem mudança de comportamento, e os demais status já tratados (`200`, `201`, `400`, `401`, `409`, `502`) continuam iguais.
- R8: O `Dockerfile` copia `src/server/client-ip.cjs` para a imagem final e o `CMD` executa `node --require ./client-ip.cjs server.js` (ou equivalente com o caminho copiado). O script `start` do `package.json` também carrega o módulo com `--require` antes de `.next/standalone/server.js`.
- R9: Testes Vitest novos cobrem:
  - a função de R1 com objetos `req` falsos (com `headers` e `rawHeaders`): grava `socket.remoteAddress` em `headers` e em `rawHeaders` mesmo com `x-web-client-ip` (inclusive `X-Web-Client-IP`), `x-forwarded-for`, `x-real-ip` e `forwarded` forjados, e não sobra nenhum valor forjado do cabeçalho interno em `rawHeaders`; dois `req` com endereços diferentes recebem valores diferentes; sem `remoteAddress`, o cabeçalho interno forjado é removido e nenhum é gravado;
  - um servidor `http` real em `127.0.0.1` com o módulo de R1 instalado: uma requisição com `X-Forwarded-For`, `X-Real-IP`, `Forwarded` e `x-web-client-ip` forjados chega ao handler com `x-web-client-ip` igual ao endereço de loopback do socket;
  - `callApi` com e sem `clientIp` (R3);
  - nas duas rotas: com `x-web-client-ip` `10.1.1.1` e `X-Forwarded-For`, `X-Real-IP` e `Forwarded` forjados, a `api` recebe `X-Forwarded-For` `10.1.1.1`; duas requisições com `x-web-client-ip` diferentes geram `X-Forwarded-For` diferentes; sem `x-web-client-ip`, a `api` não recebe `X-Forwarded-For` mesmo com `X-Forwarded-For` forjado (R4);
  - nas duas rotas: `429` da `api` com o corpo do contrato é repassado com status e corpo idênticos e sem `Set-Cookie`; `429` sem corpo de erro vira `502` (R5, R6);
  - `errorMessages` com os corpos de `429` de login e de cadastro do contrato devolve a `message` respectiva (tela, critério 9 da issue).
- R10: O `README.md` passa a dizer que o `web` envia à `api` `X-Forwarded-For` com o IP do par TCP do navegador (via `src/server/client-ip.cjs`, carregado no `CMD` da imagem e em `npm start`), sem usar cabeçalhos de IP enviados pelo cliente, e que `POST /api/auth/login` e `POST /api/auth/register` repassam o `429` da `api` (muitas tentativas) sem cookie, com a mensagem mostrada nas telas.

## Critérios de aceite
1. (R1, R9) `npm test` passa, e `src/server/client-ip.test.ts` (ou arquivo equivalente em `src/**/*.test.ts`) contém os casos de `req` falso e do servidor `http` real de R9 com cabeçalhos forjados.
2. (R2) `src/lib/client-ip.ts` exporta `CLIENT_IP_HEADER` com o valor `'x-web-client-ip'`; `grep -niE "x-forwarded-for|x-real-ip|forwarded" src/lib/client-ip.ts` não encontra leitura desses cabeçalhos.
3. (R3, R9) Em `src/lib/api.test.ts`, um teste verifica `X-Forwarded-For` igual ao `clientIp` passado e outro verifica a ausência do cabeçalho sem a opção; `npm test` passa.
4. (R4, R9) Nos `route.test.ts` de login e cadastro, os testes de R9 com `x-web-client-ip` e cabeçalhos forjados verificam, em `fetchMock.mock.calls[0][1]`, o `X-Forwarded-For` enviado; `npm test` passa.
5. (R5, R6, R9) Nos `route.test.ts`, um `429` da `api` com `{"statusCode": 429, "message": "Muitas tentativas de login. Aguarde alguns minutos e tente novamente.", "error": "Too Many Requests"}` (login) e com a mensagem de cadastro do contrato (cadastro) é respondido com status `429`, corpo idêntico e `getSetCookie()` vazio; `429` com corpo sem `message` responde `502`. `npm test` passa.
6. (R7) Os testes existentes de `415`, `400`, `401`, `409`, `200`, `201` e `502` nos `route.test.ts` continuam presentes e passando com `npm test`.
7. (R8) `grep -n "client-ip.cjs" Dockerfile package.json` mostra o `COPY` para o estágio final e o `--require` no `CMD` e no script `start`. Depois de `npm run build`, `PORT=3005 npm start` sobe o servidor, e `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3005/health` imprime `200`. `docker compose up -d --build --wait` na raiz do repo `web` termina com o serviço `healthy` (depois, `docker compose down -v`).
8. (R9) `src/lib/error-message.test.ts` tem um teste com os dois corpos de `429` do contrato, e `npm test` passa. A leitura de `login-form.tsx` e `register-form.tsx` mostra que respostas não bem-sucedidas exibem `errorMessages(body)` no bloco `role="alert"`.
9. (R10) `grep -n "X-Forwarded-For" README.md` e `grep -n "429" README.md` encontram as frases novas.

## Fora de escopo
- Contadores, janelas e o `429` em si: ficam na `api` (job filho da `api`).
- Os testes de ponta a ponta de `tests/integration/api-3/` (job de contrato do workspace).
- Mudanças visuais ou de texto em `login-form.tsx` e `register-form.tsx`: o tratamento atual de erro já mostra a mensagem.
- Suporte a proxy reverso na frente do `web` (confiar em `X-Forwarded-For` de um salto anterior), `Retry-After`, contagem por e-mail ou conta, CAPTCHA, bloqueio permanente, aviso por e-mail, limite em `GET /auth/me` e em outras rotas, firewall ou WAF.
- Enviar o IP em chamadas à `api` fora de login e cadastro (por exemplo `GET /auth/me` em `src/lib/session.ts`).
- Rodar com o IP real em `next dev`: sem o `--require`, o `web` não envia `X-Forwarded-For` e a `api` conta pelo IP do container.

## Premissas
- Cabeçalho interno próprio (`x-web-client-ip`) em vez de sobrescrever `X-Forwarded-For` no preload: a rota nunca lê um cabeçalho que o cliente possa ter mandado e que o Next possa ter mantido; o preload sempre apaga o valor do cliente antes de gravar o do socket. O nome não começa com `x-next` nem `x-middleware`, prefixos que o Next trata como internos.
- Escrever o cabeçalho interno em `req.headers` e em `req.rawHeaders`: não foi possível verificar qual dos dois o Next usa para montar o `Request` do handler, e um valor forjado que sobrasse em um deles quebraria o critério 6 da issue.
- Preload com `node --require` em vez de servidor customizado: mantém o `server.js` gerado pelo `output: 'standalone'` e só acrescenta um arquivo e um argumento ao `CMD`. A forma de interceptar a requisição (por exemplo, envolver `http.Server.prototype.emit` para o evento `request`) fica para o plano, desde que valha para toda requisição antes do Next. Os testes carregam o `.cjs` com `createRequire(import.meta.url)`.
- O `web` envia `remoteAddress` como vem do socket, inclusive no formato `::ffff:a.b.c.d`: o contrato manda a `api` normalizar e validar.
- Sem o cabeçalho interno (processo sem o preload), o `web` não envia `X-Forwarded-For`, e a `api` usa o par TCP, que é o container do `web`. É o comportamento de hoje e o que o contrato define para ausência do cabeçalho.
- O repasse do `429` exige `isErrorBody`, como já fazem `400`, `401` e `409`: um `429` malformado continua `502`, e o corpo repassado é o da `api`, sem reescrita, para manter a mensagem idêntica para e-mail cadastrado ou não (critério 7 da issue).
- A independência entre usuários que chegam pelo `web` (critério 5 da issue) é verificada pelos testes de R9: endereços de socket diferentes geram cabeçalhos internos diferentes, e cabeçalhos internos diferentes geram `X-Forwarded-For` diferentes para a `api`.
- O arquivo do preload fica em `src/server/` porque `.dockerignore` já leva `src/` ao estágio de build; não é preciso mudar `.dockerignore`.

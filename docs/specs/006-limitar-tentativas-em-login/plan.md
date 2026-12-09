# Plan: repasse do IP do usuário à api e do 429 de login e cadastro
De: `refine.md`, `spec.md` e o contrato da feature `api#3` (`feature-spec.md` do job, seções `#### IP do usuário` e `#### web`).
Alvo: `web` (jeferaupp/web), branch `factory/web-9-limitar-tentativas-em-login`.

Ambiente assumido: Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+, `curl` disponível.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Rode `npm ci --no-audit --no-fund` uma vez antes do primeiro passo (não há `node_modules`). Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Não mexer em `src/app/login/`, `src/app/register/`, `src/app/health/`, `src/lib/session.ts`, `src/lib/http.ts`, `src/lib/messages.ts`, `src/lib/error-message.ts`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `next.config.ts`, `compose.yaml`, `.dockerignore`, `.gitignore` nem `.github/`. Se `npm run build` reescrever `tsconfig.json`, desfazer com `git checkout -- tsconfig.json`.
- Não acrescentar dependência nem variável de ambiente.
- Comentários em pt-BR; identificadores em inglês. Descrições de teste (`it`) em pt-BR, no estilo das que já existem nos arquivos.

Nomes fixados por este plano (as linhas de prova procuram esses textos literais):
- Cabeçalho interno: `x-web-client-ip` (sempre em minúsculas ao gravar).
- `src/server/client-ip.cjs` (CommonJS puro, `'use strict'`, só `require('node:http')`): `module.exports = { CLIENT_IP_HEADER, applyClientIp }`, com `CLIENT_IP_HEADER = 'x-web-client-ip'` e `applyClientIp(req)`.
- `src/server/client-ip-smoke.mjs`: script ESM de verificação de ponta a ponta do `npm start` (passo 7). Fica em `src/server/` por estar na área da spec; a extensão `.mjs` o deixa fora do `include` do `tsconfig.json` (`**/*.ts`), do `include` do Vitest (`src/**/*.test.ts`) e do `next build` (nenhuma rota o importa).
- `src/lib/client-ip.ts`: `export const CLIENT_IP_HEADER = 'x-web-client-ip'` e `export function clientIpFrom(request: Request): string | null`.
- `callApi`: nova opção `clientIp?: string`; o cabeçalho enviado é a chave literal `'X-Forwarded-For'`.
- Corpos do contrato usados nos testes:
  - login: `{ statusCode: 429, message: 'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.', error: 'Too Many Requests' }`;
  - cadastro: `{ statusCode: 429, message: 'Muitas tentativas de cadastro. Aguarde e tente novamente mais tarde.', error: 'Too Many Requests' }`.

## Arquivos que mudam
- `src/server/client-ip.cjs` (novo)
- `src/server/client-ip.test.ts` (novo)
- `src/server/client-ip-smoke.mjs` (novo)
- `src/lib/client-ip.ts` (novo)
- `src/lib/client-ip.test.ts` (novo)
- `src/lib/api.ts`
- `src/lib/api.test.ts`
- `src/app/api/auth/login/route.ts`
- `src/app/api/auth/login/route.test.ts`
- `src/app/api/auth/register/route.ts`
- `src/app/api/auth/register/route.test.ts`
- `src/lib/error-message.test.ts`
- `Dockerfile`
- `package.json`
- `README.md`

## Ordem do trabalho
- [ ] 1. Criar o preload `src/server/client-ip.cjs` com os testes de `req` falso e de servidor `http` real (R1, R9).
  - Comentário no topo, em pt-BR: o módulo é carregado com `node --require` antes do `server.js` do Next; grava o IP do par TCP em `x-web-client-ip` e apaga qualquer valor desse cabeçalho vindo do cliente, deixando as três visões do `req` (`headers`, `headersDistinct`, `rawHeaders`) coerentes.
  - Motivo da ordem abaixo (escrever num comentário curto): no Node, `req.headersDistinct` é montado sob demanda a partir de `rawHeaders` usando a contagem original de cabeçalhos; mudar o tamanho de `rawHeaders` antes de materializá-lo faz a leitura lançar `TypeError` ou omitir o valor gravado.
  - `applyClientIp(req)`: `req` tem `headers` (objeto), `rawHeaders` (array de strings, pares nome e valor), `socket` (pode faltar) e, no `IncomingMessage` real, `headersDistinct` (os `req` falsos não têm). Ordem obrigatória:
    1. Materializar antes de qualquer mudança: ler `req.headers` e ler `req.headersDistinct` (guardar as duas referências em variáveis locais). Considerar `headersDistinct` só se o valor lido for objeto não nulo.
    2. Se `req.rawHeaders` for array, filtrá-lo no próprio array (sem trocar a referência): descartar todo par (índices pares e o valor seguinte) cujo nome, em minúsculas, seja `x-web-client-ip`. Montar a lista filtrada e repor no mesmo array (zerar `length` e reinserir).
    3. Em `headers` (se objeto) e em `headersDistinct` (se objeto), apagar toda chave cujo nome em minúsculas seja `x-web-client-ip` (inclusive `X-Web-Client-IP` em objetos falsos).
    4. Ler `req.socket && req.socket.remoteAddress`. Se for string não vazia, gravar o valor exato (sem normalizar, por exemplo `::ffff:172.18.0.1`) nas três visões: `headers['x-web-client-ip']` como string; `headersDistinct['x-web-client-ip']` como lista de um item (só se `headersDistinct` existir); e o par `'x-web-client-ip'`, valor ao fim de `rawHeaders`. Caso contrário, não gravar nada em nenhuma visão.
    - Não lê nem altera `x-forwarded-for`, `x-real-ip` ou `forwarded`. Não lança exceção para `req` sem `socket`, sem `rawHeaders` ou sem `headersDistinct`.
  - Instalação ao carregar o módulo: guardar `http.Server.prototype.emit` original e trocá-lo por uma função que, quando o primeiro argumento é `'request'`, `'checkContinue'` ou `'checkExpectation'` (os três eventos em que o Node entrega uma requisição HTTP nova), chama `applyClientIp` com o segundo argumento e depois devolve o resultado do `emit` original chamado com o mesmo `this` e os mesmos argumentos. Para outros eventos, só repassa. Guardar a instalação com uma marca `Symbol.for('web.clientIp.installed')` em `http.Server.prototype` para não envolver duas vezes se o módulo for carregado de novo.
  - `src/server/client-ip.test.ts` (Vitest, ambiente `node`): carregar o módulo com `createRequire(import.meta.url)` de `node:module` e `require('./client-ip.cjs')`, tipando o retorno como `{ CLIENT_IP_HEADER: string; applyClientIp: (req: unknown) => void }`. Casos em `describe('client-ip preload')`:
    - `it('grava o remoteAddress em headers e rawHeaders e descarta cabeçalhos forjados')`: `req` falso com `socket: { remoteAddress: '::ffff:172.18.0.1' }`, `headers` com `x-web-client-ip: '6.6.6.6'`, `x-forwarded-for: '1.1.1.1'`, `x-real-ip: '2.2.2.2'`, `forwarded: 'for=3.3.3.3'`, e `rawHeaders` com `X-Web-Client-IP`, `6.6.6.6`, `x-web-client-ip`, `7.7.7.7`, `X-Forwarded-For`, `1.1.1.1`, `X-Real-IP`, `2.2.2.2`, `Forwarded`, `for=3.3.3.3`. Depois de `applyClientIp`: `headers['x-web-client-ip']` igual a `'::ffff:172.18.0.1'`; nenhuma outra chave de `headers` com o nome em outra caixa; em `rawHeaders`, os pares cujo nome em minúsculas é `x-web-client-ip` são exatamente um, com valor `'::ffff:172.18.0.1'`; nenhum elemento de `rawHeaders` é `'6.6.6.6'` ou `'7.7.7.7'`; os pares de `X-Forwarded-For`, `X-Real-IP` e `Forwarded` continuam lá.
    - `it('atualiza headersDistinct quando existe')`: `req` falso igual ao anterior mais `headersDistinct` com `x-web-client-ip: ['6.6.6.6', '7.7.7.7']`; depois, `headersDistinct['x-web-client-ip']` igual a `['::ffff:172.18.0.1']`.
    - `it('chave X-Web-Client-IP forjada em headers é removida')`: `headers` com `'X-Web-Client-IP': '6.6.6.6'`, `rawHeaders` vazio, `socket.remoteAddress` `'10.0.0.5'`; depois, `Object.keys(headers)` contém só `x-web-client-ip` com `'10.0.0.5'`.
    - `it('endereços diferentes geram valores diferentes')`: dois `req` com `remoteAddress` `'10.0.0.1'` e `'10.0.0.2'`, mesmos cabeçalhos forjados; os valores gravados são esses e diferem entre si.
    - `it('sem remoteAddress remove o cabeçalho forjado e não grava nenhum')`: um `req` com `socket: {}` e outro sem `socket`, ambos com `x-web-client-ip` forjado em `headers`, `headersDistinct` e `rawHeaders`; depois, nem `headers` nem `headersDistinct` têm a chave, e `rawHeaders` não tem par com esse nome.
    - Bloco `describe('servidor http real')` com um único servidor criado em `beforeAll` e fechado em `afterAll`: `http.createServer` com `listen(0, '127.0.0.1')`. O handler, dentro de `try`, responde `200` com JSON contendo `headers['x-web-client-ip']`, `headersDistinct['x-web-client-ip']`, `socket.remoteAddress` e a lista de valores dos pares de `rawHeaders` cujo nome em minúsculas é `x-web-client-ip`; no `catch`, responde `500` com a mensagem do erro (assim um `TypeError` falha o teste na hora, sem esperar o timeout). As requisições usam `http.request` (não `fetch`), método `GET` em `/`, e o teste exige status `200`. Casos:
      - `it('recebe o IP do socket mesmo com cabeçalhos forjados')`: cabeçalhos `X-Forwarded-For: 9.9.9.9`, `X-Real-IP: 9.9.9.8`, `Forwarded: for=9.9.9.7` e `X-Web-Client-IP: 6.6.6.6`.
      - `it('grava o IP sem cabeçalho interno na requisição')`: nenhum cabeçalho extra.
      - `it('descarta duas cópias forjadas do cabeçalho interno')`: no objeto de cabeçalhos do `http.request`, `X-Web-Client-IP` recebe uma lista `['6.6.6.6', '7.7.7.7']` (o Node envia uma linha por item).
      - Nos três casos: valor de `headers` igual a `remoteAddress` e igual a `'127.0.0.1'`; `headersDistinct` igual a `['127.0.0.1']`; lista de `rawHeaders` igual a `['127.0.0.1']`.
- [ ] 2. Criar `src/lib/client-ip.ts` com o teste (R2, R9).
  - `export const CLIENT_IP_HEADER = 'x-web-client-ip'`.
  - `export function clientIpFrom(request: Request): string | null`: lê `request.headers.get(CLIENT_IP_HEADER)`; `null` devolve `null`; tira espaços das pontas; string vazia devolve `null`; senão devolve o valor.
  - Comentário curto em pt-BR: o valor vem do preload `src/server/client-ip.cjs` e é o único IP confiável. Regra rígida do critério 2 da spec: o arquivo inteiro (código, comentários e nomes) não pode conter as palavras `x-forwarded-for`, `x-real-ip` nem `forwarded`, em nenhuma caixa.
  - `src/lib/client-ip.test.ts`, `describe('clientIpFrom')`:
    - `it('devolve o valor do cabeçalho interno sem espaços')`: `Request` com `x-web-client-ip: '  10.1.1.1 '` devolve `'10.1.1.1'`.
    - `it('devolve null sem o cabeçalho ou com valor vazio')`: sem cabeçalho e com `'   '`, ambos `null`.
    - `it('ignora cabeçalhos de IP enviados pelo cliente')`: `Request` só com `X-Forwarded-For: 1.1.1.1`, `X-Real-IP: 2.2.2.2` e `Forwarded: for=3.3.3.3` devolve `null` (estes nomes podem aparecer no teste, não em `client-ip.ts`).
    - `it('usa o mesmo nome de cabeçalho do preload')`: carregar `../server/client-ip.cjs` com `createRequire(import.meta.url)` e comparar o `CLIENT_IP_HEADER` dele com o de `./client-ip`.
- [ ] 3. Acrescentar a opção `clientIp` a `callApi` com os testes (R3, R9).
  - `src/lib/api.ts`: o tipo de `options` passa a ser `{ method: 'GET' | 'POST'; json?: Record<string, unknown>; token?: string; clientIp?: string }`. Depois do `Authorization`, se `options.clientIp` for string não vazia, `headers['X-Forwarded-For'] = options.clientIp`. Nenhum outro cabeçalho de IP. Comentário curto: envia um único endereço, o do par TCP, e nunca repassa cabeçalho de IP do navegador.
  - `src/lib/api.test.ts`, no `describe('callApi')` existente, com o padrão `okFetch` e `fetchMock.mock.calls[0][1]`:
    - `it('envia X-Forwarded-For com o clientIp')`: `callApi('/auth/login', { method: 'POST', json: {}, clientIp: '10.1.1.1' })`; `(init.headers as Record<string, string>)['X-Forwarded-For']` igual a `'10.1.1.1'`.
    - `it('sem clientIp não envia cabeçalho de IP')`: duas chamadas, uma sem a opção e outra com `clientIp: ''`; para cada uma, as chaves de `init.headers` em minúsculas não incluem `x-forwarded-for`, `x-real-ip` nem `forwarded`.
- [ ] 4. Enviar o IP e repassar o `429` no login, com os testes (R4, R5, R7, R9).
  - `src/app/api/auth/login/route.ts`: importar `clientIpFrom` de `../../../../lib/client-ip`. Na chamada a `callApi('/auth/login', ...)`, acrescentar `clientIp: clientIpFrom(request) ?? undefined`. A checagem `415` e a de corpo `400` continuam antes, sem mudança. A condição de repasse vira `(status === 400 || status === 401 || status === 429) && isErrorBody(apiBody)`, com o mesmo `Response.json(apiBody, { status })` (sem `Set-Cookie`). O resto não muda. Atualizar o comentário acima de `POST` citando o IP e o `429`.
  - `src/app/api/auth/login/route.test.ts` (o helper `loginRequest` já aceita cabeçalhos; manter os testes atuais sem mudança). Constante `LOGIN_429` com o corpo de login fixado acima. Novos casos:
    - `it('envia à api o IP do cabeçalho interno e ignora cabeçalhos forjados')`: `stubApi` com o `200` de sucesso; cabeçalhos `Content-Type: application/json`, `x-web-client-ip: 10.1.1.1`, `X-Forwarded-For: 6.6.6.6, 7.7.7.7`, `X-Real-IP: 8.8.8.8`, `Forwarded: for=9.9.9.9`; em `fetchMock.mock.calls[0][1]`, `headers['X-Forwarded-For']` igual a `'10.1.1.1'` e nenhuma chave em minúsculas igual a `x-real-ip` ou `forwarded`.
    - `it('requisições com IPs diferentes geram X-Forwarded-For diferentes')`: aqui não usar `stubApi` (ele devolve o mesmo `Response`, cujo corpo só pode ser lido uma vez); usar `vi.stubGlobal('fetch', vi.fn(async () => jsonResponse(corpo de sucesso, 200)))`. Dois `POST` com `x-web-client-ip` `10.1.1.1` e `10.2.2.2`, ambos com o mesmo `X-Forwarded-For` forjado; os `X-Forwarded-For` enviados nas chamadas 0 e 1 são `'10.1.1.1'` e `'10.2.2.2'`.
    - `it('sem cabeçalho interno não envia X-Forwarded-For mesmo com cabeçalho forjado')`: cabeçalhos `Content-Type` e `X-Forwarded-For: 6.6.6.6`; as chaves enviadas em minúsculas não incluem `x-forwarded-for`.
    - `it('repassa 429 da api sem cookie')`: `stubApi(jsonResponse(LOGIN_429, 429))`; status `429`, `await response.json()` igual a `LOGIN_429`, `getSetCookie()` igual a `[]`.
    - `it('429 sem corpo de erro devolve 502')`: `stubApi(jsonResponse({ statusCode: 429, error: 'Too Many Requests' }, 429))`; status `502`, `message` igual a `API_UNAVAILABLE_MESSAGE`, `getSetCookie()` igual a `[]`.
- [ ] 5. Enviar o IP e repassar o `429` no cadastro, com os testes (R4, R6, R7, R9).
  - `src/app/api/auth/register/route.ts`: mesma importação e mesmo `clientIp: clientIpFrom(request) ?? undefined` na chamada a `callApi('/auth/register', ...)`. A condição vira `(status === 400 || status === 409 || status === 429) && isErrorBody(apiBody)`. O resto não muda.
  - `src/app/api/auth/register/route.test.ts`: o helper passa a ser `registerRequest(payload: unknown, contentType: string | null = 'application/json', extraHeaders: Record<string, string> = {}): Request`; com `contentType` string, os cabeçalhos são `{ 'Content-Type': contentType, ...extraHeaders }` (escrever a junção dos dois objetos); com `null`, continua sem cabeçalho. As chamadas atuais ficam iguais. Constante `REGISTER_429` com o corpo de cadastro fixado acima. Mesmos cinco casos novos do passo 4, adaptados: corpo de cadastro `{ name: 'Ana', email: 'ana@ex.com', password: PASSWORD }`, resposta de sucesso `201` com `{ id: 'uuid-1', name: 'Ana', email: 'ana@ex.com' }`, `REGISTER_429` no repasse e o `vi.fn(async () => ...)` com resposta nova a cada chamada no caso de dois IPs.
- [ ] 6. Garantir que a tela mostra a mensagem do `429` (R9).
  - `src/lib/error-message.test.ts`: `it('corpos de 429 do contrato devolvem a message')`: `errorMessages` com o corpo de login devolve `['Muitas tentativas de login. Aguarde alguns minutos e tente novamente.']`; com o de cadastro devolve `['Muitas tentativas de cadastro. Aguarde e tente novamente mais tarde.']`.
  - Não mexer em `login-form.tsx` nem `register-form.tsx`: os dois já mostram `errorMessages(body)` no bloco `role="alert"` para qualquer status sem sucesso.
- [ ] 7. Carregar o preload na imagem e no `npm start`, com a verificação de ponta a ponta (R8).
  - `Dockerfile`, estágio final, depois do `COPY` de `.next/static`: `COPY --from=build --chown=node:node /app/src/server/client-ip.cjs ./client-ip.cjs`. O `CMD` passa a ser `["node", "--require", "./client-ip.cjs", "server.js"]`. Atualizar o comentário do estágio final citando o preload.
  - `package.json`, script `start`: `node --require ./src/server/client-ip.cjs .next/standalone/server.js`. Nada mais muda no arquivo.
  - `src/server/client-ip-smoke.mjs` (novo, ESM, só módulos `node:` embutidos e `fetch` global). Comentário no topo em pt-BR: prova que o servidor compilado (`npm start`) entrega à `api` o IP do socket gravado pelo preload; exige `npm run build` antes. Comportamento, nesta ordem:
    1. Sobe uma `api` falsa com `http.createServer` em `127.0.0.1`, porta `0`. Para qualquer requisição, guarda o valor de `x-forwarded-for` recebido (ou a ausência dele) e responde `401` com JSON `{ statusCode: 401, message: 'Credenciais inválidas.', error: 'Unauthorized' }` e `Content-Type: application/json`.
    2. Inicia `npm start` com `child_process.spawn`, `detached: true` (vira líder de um grupo de processos), saída herdada do pai e ambiente igual ao do processo atual mais `PORT=3095`, `HOSTNAME=127.0.0.1` e `API_INTERNAL_URL=http://127.0.0.1:` seguido da porta da `api` falsa. Precisa ser `npm start`, e não `node` direto, para que remover o `--require` do script faça a verificação falhar.
    3. Consulta `http://127.0.0.1:3095/health` a cada 500 ms, por até 30 s, até receber `200`; se não receber, falha.
    4. Envia `POST http://127.0.0.1:3095/api/auth/login` com `Content-Type: application/json`, `X-Forwarded-For: 6.6.6.6`, `X-Web-Client-IP: 7.7.7.7` e corpo `{"email":"ana@ex.com","password":"Senha-Forte-123"}`.
    5. Falha se o status da resposta do `web` não for `401` (prova que a chamada chegou à `api` falsa). Falha se o valor guardado pela `api` falsa não for exatamente `127.0.0.1` ou `::ffff:127.0.0.1` (sem o preload, a rota não envia o cabeçalho e o valor fica ausente; com cabeçalho forjado vazando, aparece `6.6.6.6` ou `7.7.7.7`). Cada falha imprime em `stderr` o motivo e o valor obtido.
    6. Em `finally`: encerra o grupo inteiro do `npm start` com `process.kill` usando o pid negativo e `SIGTERM` (ignorando erro se já terminou), para não deixar o `next-server` filho preso à porta, e fecha a `api` falsa. Um temporizador geral de 60 s encerra tudo e sai com código `1`.
    7. Sai com código `0` quando tudo passou e `1` em qualquer falha; imprime `client-ip smoke ok` em caso de sucesso.

- [ ] 8. Descrever o repasse no `README.md` (R10).
  - Logo depois da linha que começa com `- Cookie `, acrescentar duas linhas:
    - uma que começa com ``- IP do usuário:`` e diz que o `web` envia à `api`, em login e cadastro, `X-Forwarded-For` com o IP do par TCP do navegador, gravado por `src/server/client-ip.cjs` (carregado com `--require` no `CMD` da imagem e em `npm start`), sem usar `X-Forwarded-For`, `X-Real-IP` ou `Forwarded` enviados pelo cliente; em `next dev`, sem o preload, não envia o cabeçalho;
    - uma que começa com ``- Muitas tentativas:`` e diz que `POST /api/auth/login` e `POST /api/auth/register` repassam o `429` da `api` com o mesmo corpo, sem cookie, e que as telas `/login` e `/register` mostram a mensagem.
  - Nada mais muda no README.

## Riscos
- Passo 1: o Node lê `req.headers` (checagens de `host` e `expect`) antes de emitir `request`, então `headers` já está montado quando o preload roda. O perigo é `headersDistinct`, montado sob demanda a partir de `rawHeaders` com a contagem original de cabeçalhos: se `rawHeaders` mudar de tamanho antes, a leitura lança `TypeError` (duas cópias forjadas) ou omite o valor gravado (nenhuma cópia). Por isso o preload lê `headers` e `headersDistinct` antes de filtrar `rawHeaders` e grava nas três visões. Os três casos com servidor `http` real (com cópia forjada, sem cópia e com duas cópias) são a prova; o handler responde `500` em exceção para o teste falhar na hora.
- Passo 1: não se sabe qual visão do `req` o Next 16.5.1 usa para montar o `Request` do handler; o preload mantém as três coerentes. Se o `emit` não for envolvido em `http.Server.prototype`, o Next não verá o cabeçalho e a `api` contará pelo container do `web`.
- Passo 7: só `src/server/client-ip-smoke.mjs` prova o caminho preload, Next compilado, rota, `X-Forwarded-For` na `api`. Os testes unitários e o `/health` passam mesmo sem o `--require`. A verificação precisa iniciar `npm start` (não `node` direto) e matar o grupo de processos com pid negativo; senão o `next-server` filho continua na porta `3095` e quebra a execução seguinte.
- Passo 2: o grep do critério 2 não diferencia maiúsculas e pega comentários; qualquer menção às palavras proibidas em `src/lib/client-ip.ts` quebra a prova.
- Passos 4 e 5: `stubApi` usa `mockResolvedValue` com um único `Response`; no caso de duas requisições, a segunda leria corpo já consumido e daria `502`. Daí o `vi.fn` com resposta nova por chamada.
- Passo 7: `npm run build` pode reescrever `tsconfig.json`; a linha de prova restaura com `git checkout -- tsconfig.json`. `.next/` e `next-env.d.ts` estão no `.gitignore`. A verificação usa a porta `3095` e o Docker usa `WEB_PORT=3096` e projeto `-p web9plan` para não colidir com outro job em paralelo.
- Os testes de ponta a ponta de `tests/integration/api-3/` do workspace dependem do `--require` no `CMD` e do repasse do `429` com corpo idêntico.

## Prova
```validate
[1] npm ci --no-audit --no-fund && grep -qF "'x-web-client-ip'" src/server/client-ip.cjs && grep -qF 'applyClientIp' src/server/client-ip.cjs && grep -qF 'http.Server.prototype.emit' src/server/client-ip.cjs && grep -qF 'headersDistinct' src/server/client-ip.cjs
[1] grep -qF 'createRequire' src/server/client-ip.test.ts && grep -qF 'X-Web-Client-IP' src/server/client-ip.test.ts && grep -qF "'127.0.0.1'" src/server/client-ip.test.ts && grep -qF 'headersDistinct' src/server/client-ip.test.ts && grep -qF "'7.7.7.7'" src/server/client-ip.test.ts && npx vitest run src/server/client-ip.test.ts
[2] grep -qF "export const CLIENT_IP_HEADER = 'x-web-client-ip'" src/lib/client-ip.ts && grep -qE '^export function clientIpFrom\(request: Request\): string \| null' src/lib/client-ip.ts
[2] ! grep -qiE 'x-forwarded-for|x-real-ip|forwarded' src/lib/client-ip.ts && npx vitest run src/lib/client-ip.test.ts
[3] grep -qF 'clientIp?: string' src/lib/api.ts && grep -qF "'X-Forwarded-For'" src/lib/api.ts && grep -qF 'clientIp' src/lib/api.test.ts && npx vitest run src/lib/api.test.ts
[4] grep -qF 'clientIpFrom(request)' src/app/api/auth/login/route.ts && grep -qF 'status === 429' src/app/api/auth/login/route.ts
[4] grep -qF 'Muitas tentativas de login' src/app/api/auth/login/route.test.ts && grep -qF '10.2.2.2' src/app/api/auth/login/route.test.ts && grep -qF 'X-Real-IP' src/app/api/auth/login/route.test.ts && npx vitest run src/app/api/auth/login
[5] grep -qF 'clientIpFrom(request)' src/app/api/auth/register/route.ts && grep -qF 'status === 429' src/app/api/auth/register/route.ts
[5] grep -qF 'Muitas tentativas de cadastro' src/app/api/auth/register/route.test.ts && grep -qF '10.2.2.2' src/app/api/auth/register/route.test.ts && grep -qF 'extraHeaders' src/app/api/auth/register/route.test.ts && npx vitest run src/app/api/auth/register
[6] grep -qF 'Muitas tentativas de login' src/lib/error-message.test.ts && grep -qF 'Muitas tentativas de cadastro' src/lib/error-message.test.ts && npx vitest run src/lib/error-message.test.ts
[7] grep -qF '/app/src/server/client-ip.cjs ./client-ip.cjs' Dockerfile && grep -qF 'CMD ["node", "--require", "./client-ip.cjs", "server.js"]' Dockerfile
[7] grep -qF '"start": "node --require ./src/server/client-ip.cjs .next/standalone/server.js"' package.json && node --require ./src/server/client-ip.cjs -e "process.exit(0)"
[7] npm run build && git checkout -- tsconfig.json && node src/server/client-ip-smoke.mjs
[8] grep -qF 'X-Forwarded-For' README.md && grep -qF 'client-ip.cjs' README.md && grep -qF '429' README.md && grep -qE '^- Muitas tentativas:' README.md && grep -qE '^- IP do usuário:' README.md
npm ci --no-audit --no-fund
git diff --quiet origin/main -- src/app/login src/app/register src/app/health src/lib/error-message.ts
npm test
npm run build && git checkout -- tsconfig.json
docker compose config -q
sh -c 'WEB_PORT=3096 docker compose -p web9plan up -d --build --wait; rc=$?; docker compose -p web9plan down -v; exit $rc'
```
R1 é provado pelas linhas `[1]`: o preload existe com o cabeçalho interno, `applyClientIp`, o `emit` envolvido e o tratamento de `headersDistinct`, e `npx vitest run` executa os casos de `req` falso e os três do servidor `http` real (cópia forjada, nenhuma cópia, duas cópias), que verificam `headers`, `headersDistinct` e `rawHeaders`; a terceira linha `[7]` confirma o mesmo comportamento no servidor Next compilado. R2 pelas linhas `[2]` (constante, assinatura, ausência das palavras proibidas e testes de `clientIpFrom`). R3 pela linha `[3]`. R4 pelas linhas `[4]` e `[5]` (`clientIpFrom` nas duas rotas e testes com cabeçalhos forjados e IPs diferentes) e pela terceira linha `[7]`, em que `X-Forwarded-For` e `X-Web-Client-IP` forjados não chegam à `api` falsa. R5 pelas linhas `[4]` (repasse do `429` com corpo idêntico, sem cookie, e `502` sem corpo de erro); R6 pelas linhas `[5]`. R7 pelos testes atuais de `415`, `400`, `401`, `409`, `200`, `201` e `502` mantidos e rodados por `npx vitest run` em `[4]` e `[5]` e por `npm test`. R8 pelas linhas `[7]`: `COPY`, `CMD`, script `start`, carga do preload por `--require` e a verificação `client-ip-smoke.mjs`, que sobe `npm start` e falha se o `--require` faltar no script; a linha final do Docker confirma o serviço `healthy` com o novo `CMD`. R9 pelos testes rodados em `[1]` a `[6]` e por `npm test`; a linha `git diff` confirma que as telas não mudaram. R10 pela linha `[8]`.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | Revisão 1: `applyClientIp` lê `headers` e `headersDistinct` antes de filtrar `rawHeaders` e grava nas três visões; testes com servidor real sem cópia e com duas cópias forjadas; verificação de ponta a ponta `src/server/client-ip-smoke.mjs` com `npm start` e `api` falsa no passo 7; Riscos reescritos. |

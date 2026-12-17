# web

App Next.js (App Router) em TypeScript: cadastro, login e área protegida por sessão. Usa a `api` como intermediário: o navegador nunca fala com a `api`.

- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vitest, Node 24.
- Páginas: `/` (área protegida com o botão "Sair"; sem sessão válida redireciona para `/login`), `/login`, `/register`.
- Tema: claro ou escuro conforme o tema do sistema (`prefers-color-scheme`). O botão no canto da tela alterna entre claro e escuro, e a escolha fica salva no navegador (`localStorage`, chave `theme`).
- Endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /health`.
- Sessão só com JSON: `POST /api/auth/register` e `POST /api/auth/login` só aceitam `Content-Type: application/json` (parâmetros como `; charset=utf-8` e maiúsculas são aceitos) e respondem `415` caso contrário, ou sem o cabeçalho, sem chamar a `api` e sem cookie.
- Cookie `session`: guarda o token da `api` com `HttpOnly`, `Secure` e `SameSite=Lax`, sempre. No stack local, o acesso considerado é `http://localhost` em Chrome ou Firefox, que guardam cookie `Secure` nesse endereço mesmo por HTTP.
- IP do usuário: em login e cadastro, o `web` envia à `api` o cabeçalho `X-Forwarded-For` com o IP do par TCP do navegador, gravado por `src/server/client-ip.cjs` (carregado com `--require` no `CMD` da imagem e em `npm start`). Os cabeçalhos `X-Forwarded-For`, `X-Real-IP` e `Forwarded` enviados pelo cliente não são usados. Esse preload também grava um registro no processo (`globalThis`, chave `Symbol.for('web.clientIp.active')`). Em `next dev`, sem o preload, esse registro não existe: o `web` ignora `x-web-client-ip` e não envia `X-Forwarded-For` à `api`, que então conta as tentativas pelo IP do `web`.
- Senha: `/login` e `/register` têm um botão "Mostrar"/"Ocultar". O campo começa oculto, volta a ficar oculto no envio e a escolha não é salva.
- Muitas tentativas: `POST /api/auth/login` e `POST /api/auth/register` repassam o `429` da `api` com o mesmo corpo, sem cookie. As telas `/login` e `/register` mostram a mensagem.
- Logout: `POST /api/auth/logout` só aceita `Content-Type: application/json` (mesma regra e mesmo `415` de login e cadastro) e ignora o corpo. Responde `204` sem corpo, com `Set-Cookie` que expira `session` (`Max-Age=0`) com os mesmos atributos do cookie do login. Funciona sem cookie ou com cookie inválido e não chama a `api`. `GET /api/auth/logout` não encerra a sessão. O token não é revogado: continua válido na `api` até expirar (1 hora).
- Variáveis:
  - `API_INTERNAL_URL`: endereço da `api` visto pelo servidor do `web` (padrão `http://api:3000`).
  - `WEB_PORT`: porta publicada no host (padrão `3001`).
  - `WEB_API_INTERNAL_URL`: valor de `API_INTERNAL_URL` no compose do `web` (padrão `http://api:3000`).

Cadastro e login exigem a `api` no mesmo stack, subida pelo `compose.yaml` do workspace. Sozinho, `/` redireciona para `/login`, cadastro e login devolvem `502` e o logout funciona (responde `204`), porque não chama a `api`.

Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+:

```bash
npm ci
npm test
npm run build
docker compose up -d --build --wait   # porta 3001; mude com WEB_PORT
docker compose down -v
```

## Teste E2E do seletor de tema

Verifica em navegador real (Chromium) que Esc no seletor de tema preserva o tema aplicado, o valor salvo e o foco.

```bash
npm ci
npx playwright install chromium   # uma vez; baixa o navegador
npm run test:e2e
```

- Sobe `next dev` em `127.0.0.1:3100`. Falha se outro `next dev` já usa esta pasta (bloqueio do `.next`); pare-o antes.
- Cenários com a lista aberta: se a seta mudar o valor antes do Esc, a lista não abriu e o teste é pulado (skip) com esse motivo. Se a lista abriu e o Esc muda o valor, o teste falha.
- Limitação conhecida: no Chromium automatizado, o Esc confirma a opção destacada (um `<select>` puro faz o mesmo). Por isso esses dois cenários falham neste ambiente. Confirme o comportamento real em um navegador comum.

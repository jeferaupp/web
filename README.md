# web

App Next.js (App Router) em TypeScript: cadastro, login e área protegida por sessão. Usa a `api` como intermediário: o navegador nunca fala com a `api`.

- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vitest, Node 24.
- Páginas: `/` (área protegida; sem sessão válida redireciona para `/login`), `/login`, `/register`.
- Tema: claro ou escuro conforme o tema do sistema (`prefers-color-scheme`). O botão no canto da tela alterna entre claro e escuro, e a escolha fica salva no navegador (`localStorage`, chave `theme`).
- Endpoints: `POST /api/auth/register`, `POST /api/auth/login`, `GET /health`.
- Cookie `session`: guarda o token da `api` com `HttpOnly` e `SameSite=Lax`. No stack local (HTTP) não tem `Secure`.
- Variáveis:
  - `API_INTERNAL_URL`: endereço da `api` visto pelo servidor do `web` (padrão `http://api:3000`).
  - `WEB_PORT`: porta publicada no host (padrão `3001`).
  - `WEB_API_INTERNAL_URL`: valor de `API_INTERNAL_URL` no compose do `web` (padrão `http://api:3000`).

Cadastro e login exigem a `api` no mesmo stack, subida pelo `compose.yaml` do workspace. Sozinho, `/` redireciona para `/login` e os endpoints de sessão devolvem `502`.

Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+:

```bash
npm ci
npm test
npm run build
docker compose up -d --build --wait   # porta 3001; mude com WEB_PORT
docker compose down -v
```

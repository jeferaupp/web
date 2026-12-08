# Plan: estilização das telas de login, cadastro e área protegida com Tailwind
De: `refine.md` e `spec.md` (issue #5 do `web`).
Alvo: `web` (jeferaupp/web), branch `factory/web-5-estilizar-as-telas-com`.

Ambiente assumido: Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+, acesso ao registry do npm.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Não rode gerador (`npx tailwindcss init` ou parecido) e não crie `tailwind.config.*`, bloco `@theme`, `@apply`, `@layer` nem plugin do Tailwind.
- Nas telas, mude só o atributo `className` e acrescente wrappers `div` sem texto quando o plano mandar. Não altere textos, `metadata`, atributos dos `input` (`id`, `name`, `type`, `autoComplete`, `required`, `minLength`), `htmlFor`, `href`, `fetch`, `window.location.assign`, `redirect`, `role="alert"`, a lógica de estado nem os imports.
- Cada `className` usa exatamente a string de classes definida na tabela abaixo, com as classes na mesma ordem e separadas por um espaço: as linhas de prova procuram essas strings literais. Escreva o atributo como `className="classes"` (aspas duplas, sem template string, sem `clsx`).
- Não mexer em `src/lib/`, `src/app/api/`, `src/app/health/`, arquivos `*.test.ts`, `compose.yaml`, `.github/` nem `vitest.config.ts`.

Tabela de classes (paleta padrão do Tailwind v4, sem tema customizado). Cada nome entre crases abaixo é o identificador usado no resto do plano:
- `BODY` (no `body` de `src/app/layout.tsx`): `min-h-screen bg-gray-100 text-gray-900 antialiased`
- `MAIN` (no `main` das três telas): `flex min-h-screen items-center justify-center px-4 py-8`
- `CARD` (wrapper `div` novo, filho único do `main`, envolve todo o conteúdo que hoje está no `main`): `w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm`
- `TITLE` (no `h1` das três telas): `mb-6 text-2xl font-semibold text-gray-900`
- `TEXT` (no `p` de saudação de `src/app/page.tsx`): `text-base text-gray-900`
- `FORM` (no `form`): `flex flex-col gap-4`
- `FIELD` (no `div` que envolve cada par rótulo e campo): `flex flex-col gap-1`
- `LABEL` (em cada `label`): `text-sm font-medium text-gray-900`
- `INPUT` (em cada `input`): `w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`
- `BUTTON` (no `button type="submit"`): `w-full cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60`
- `ALERT` (no `div role="alert"`; os `p` de mensagem ficam sem classe): `mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800`
- `LINKROW` (no `p` que envolve o link para a outra tela): `mt-6 text-sm text-gray-900`
- `LINK` (no `a`): `rounded-sm text-gray-900 underline underline-offset-2 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`

Pares de contraste que justificam a paleta (valores padrão do Tailwind v4, conferidos no DevTools): `gray-900` sobre branco e sobre `gray-100` acima de 15:1; borda `gray-500` sobre branco cerca de 4,8:1; botão `gray-900` sobre branco acima de 15:1 e texto branco sobre `gray-900` acima de 15:1 (sobre `gray-700` no hover, acima de 9:1); `red-800` sobre `red-50` acima de 7:1; anel de foco `blue-700` sobre branco e sobre `gray-100` acima de 5:1. O botão desabilitado (`opacity-60`) é componente inativo e fica fora da exigência de contraste da WCAG.

## Arquivos que mudam
- `package.json`
- `package-lock.json`
- `postcss.config.mjs` (novo)
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/app/login/page.tsx`
- `src/app/register/page.tsx`
- `src/app/login/login-form.tsx`
- `src/app/register/register-form.tsx`
- `Dockerfile`
- `.dockerignore`
- `README.md`

## Ordem do trabalho
- [ ] 1. Integrar o Tailwind v4 ao build e trocar o CSS escrito à mão pelo import do Tailwind (R1, R2, R3).
  - Instalar com `npm install --save-dev --save-exact --no-audit --no-fund tailwindcss@4.3.5 @tailwindcss/postcss@4.3.5 postcss@8.5.34` (8.5.34 é a versão estável atual de `postcss` no npm). Não editar o lock à mão. Conferir que as três entradas ficaram em `devDependencies`, sem `^` nem `~`, e que nenhuma outra versão do `package.json` mudou.
  - Criar `postcss.config.mjs` na raiz: módulo ES com um comentário curto em pt-BR e `export default` de um objeto cuja chave `plugins` é um objeto com uma única chave `'@tailwindcss/postcss'` de valor objeto vazio. Nenhum outro plugin (nem `autoprefixer`).
  - `src/app/globals.css` passa a ter só duas linhas de conteúdo: um comentário em pt-BR (por exemplo `/* Tailwind CSS v4: as telas usam classes utilitárias no className. */`) e a linha exata `@import "tailwindcss";`. Remover todas as regras atuais (`body`, `main`, `h1`, `form > div`, `label`, `input`, `button`, `button:disabled`).
  - `src/app/layout.tsx`: o `body` recebe `className` igual a `BODY`. Nada mais muda (o `import './globals.css'`, o `metadata` com `title: 'Web'` e o `html lang="pt-BR"` ficam iguais).
  - Rodar `npm run build`. Se o Next reescrever `tsconfig.json`, desfazer com `git checkout -- tsconfig.json` e reportar no commit; o plano não prevê mudança nesse arquivo.
- [ ] 2. Aplicar o cartão centralizado e o título nas três telas (R4, R5, R9).
  - Em `src/app/login/page.tsx`, `src/app/register/page.tsx` e `src/app/page.tsx`: o `main` recebe `className` igual a `MAIN`; dentro dele, um único `div` novo com `className` igual a `CARD` envolve o conteúdo que hoje é filho direto do `main` (o `h1` e o formulário, ou o `h1` e o `p` de saudação), na mesma ordem.
  - O `h1` das três telas recebe `className` igual a `TITLE`.
  - Em `src/app/page.tsx`, o `p` com `Olá, {user.name}` recebe `className` igual a `TEXT`. O `export const dynamic = 'force-dynamic'`, o comentário sobre `redirect` e a chamada `redirect('/login')` ficam como estão.
  - Largura: nenhuma largura fixa em `px` ou `w-` numérico; o cartão usa `w-full max-w-md` e o `main` usa `px-4`, o que mantém a tela sem rolagem horizontal em 360 px e centralizada em 1280 px.
- [ ] 3. Estilizar os formulários de login e cadastro com alerta, foco e estado desabilitado (R4, R6, R7, R8, R9).
  - Em `src/app/login/login-form.tsx` e `src/app/register/register-form.tsx`, aplicar a mesma regra nos dois arquivos:
    - `form` recebe `FORM`; cada `div` de campo recebe `FIELD`; cada `label` recebe `LABEL`; cada `input` recebe `INPUT` (no `input` de senha do cadastro, que já está quebrado em várias linhas, acrescentar `className` como mais uma linha de atributo, sem mexer nos outros).
    - O `button type="submit"` recebe `BUTTON`; o `disabled={pending}` e o texto alternado (`Entrando`/`Entrar`, `Criando conta`/`Criar conta`) ficam iguais.
    - O `div role="alert"` recebe `ALERT`, com o `className` escrito logo depois de `role="alert"` na mesma linha (a prova procura `role="alert" className=` seguido das classes); continua renderizado só quando `errors.length > 0` e com um `p` por mensagem (`key={index}`), sem classe nos `p`.
    - O `p` do link recebe `LINKROW` e o `a` recebe `LINK`; o `href` (`/register` no login, `/login` no cadastro) e o texto do link ficam iguais.
  - Contagens esperadas: `INPUT` aparece 2 vezes em `login-form.tsx` e 3 em `register-form.tsx`; `FIELD` e `LABEL` com as mesmas contagens; `FORM`, `BUTTON`, `ALERT`, `LINKROW` e `LINK` aparecem 1 vez em cada arquivo.
  - Rodar `npm run build` e conferir que o CSS gerado em `.next/static` contém as classes (por exemplo `max-w-md` e `bg-red-50`). Essa busca só prova que o Tailwind processa o build: a detecção automática do v4 também lê os `.md` de `docs/`, que citam essas classes. O uso nos componentes é provado pelas linhas de `className`. Não restringir a detecção com `source()` nem `@source`. Rodar `npm test` sem alterar nenhum `*.test.ts`.
- [ ] 4. Levar o `postcss.config.mjs` para a imagem Docker (R10).
  - `Dockerfile`, estágio `build`: trocar a linha `COPY tsconfig.json next.config.ts ./` por uma que copie `tsconfig.json`, `next.config.ts` e `postcss.config.mjs` para `./`, mantendo-a antes de `RUN npm run build`. O estágio final não muda (o CSS vai em `.next/static`, já copiado).
  - `.dockerignore`: acrescentar a linha exata `!postcss.config.mjs` logo após `!next.config.ts`, antes da linha `src/**/*.test.ts`.
  - Rodar `docker compose config -q` para garantir que o compose segue válido (linha global do bloco de prova).
- [ ] 5. Citar o Tailwind CSS v4 na linha de stack do README (R11).
  - Em `README.md`, a linha que começa com `- Stack:` passa a ser `- Stack: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Vitest, Node 24.`. Nada mais muda no README.

## Riscos
- Passo 1: o preflight do Tailwind zera margens e estilos de `h1`, `p`, `button` e `input`; até o passo 3 as telas ficam sem estilo visual, mas funcionais. O `button` perde o `cursor: pointer` padrão, por isso `BUTTON` traz `cursor-pointer`.
- Passo 1: o `next build` pode reescrever `tsconfig.json`; o plano não prevê mudança nesse arquivo, então desfazer e seguir.
- Passo 3: `hover:bg-gray-700` também vale com o botão desabilitado; o `opacity-60` e o `cursor-not-allowed` continuam deixando o estado desabilitado visível, o que basta para R7.
- Passo 3: qualquer mudança acidental em texto, atributo de `input`, `href` ou `fetch` quebra os testes de contrato do workspace (`tests/integration/template-1/`); as linhas `[2]` e `[3]` conferem essas strings.
- Passo 4: sem `postcss.config.mjs` na imagem, o build do Docker não falha, mas serve o CSS sem as utilidades geradas; por isso a prova procura o arquivo no `Dockerfile` e no `.dockerignore`.
- R5 (sem rolagem horizontal em 360 px) e a aparência do foco dependem de navegador; a prova automática confere as classes responsáveis, e a conferência visual fica para a revisão do PR conforme os critérios 5 a 7 da spec.

## Prova
```validate
[1] test "$(npm pkg get devDependencies.tailwindcss)" = '"4.3.5"' && npm ci --no-audit --no-fund && npm ls tailwindcss @tailwindcss/postcss postcss
[1] test "$(npm pkg get devDependencies.tailwindcss)" = '"4.3.5"'
[1] test "$(npm pkg get 'devDependencies.@tailwindcss/postcss')" = '"4.3.5"'
[1] test "$(npm pkg get devDependencies.postcss)" = '"8.5.34"'
[1] grep -qF '@tailwindcss/postcss' postcss.config.mjs
[1] node -e "import('./postcss.config.mjs').then((m) => process.exit(Object.keys(m.default.plugins).join() === '@tailwindcss/postcss' ? 0 : 1))"
[1] grep -qxF '@import "tailwindcss";' src/app/globals.css
[1] ! grep -nE '^\s*(body|main|h1|form|label|input|button)\b' src/app/globals.css
[1] grep -qF 'className="min-h-screen bg-gray-100 text-gray-900 antialiased"' src/app/layout.tsx
[1] grep -qF 'className="min-h-screen bg-gray-100 text-gray-900 antialiased"' src/app/layout.tsx && npm run build
[2] test "$(grep -lF 'className="flex min-h-screen items-center justify-center px-4 py-8"' src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx | wc -l)" = 3
[2] test "$(grep -lF 'className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm"' src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx | wc -l)" = 3
[2] test "$(grep -lF 'className="mb-6 text-2xl font-semibold text-gray-900"' src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx | wc -l)" = 3
[2] grep -qF 'className="text-base text-gray-900"' src/app/page.tsx
[2] grep -qF 'className="flex min-h-screen items-center justify-center px-4 py-8"' src/app/page.tsx && grep -qF "redirect('/login')" src/app/page.tsx && grep -qF 'Área protegida' src/app/page.tsx && grep -qF "title: 'Entrar'" src/app/login/page.tsx && grep -qF "title: 'Criar conta'" src/app/register/page.tsx
[3] test "$(grep -cF 'className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"' src/app/login/login-form.tsx)" = 2
[3] test "$(grep -cF 'className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"' src/app/register/register-form.tsx)" = 3
[3] test "$(grep -cF 'className="text-sm font-medium text-gray-900"' src/app/login/login-form.tsx)" = 2 && test "$(grep -cF 'className="text-sm font-medium text-gray-900"' src/app/register/register-form.tsx)" = 3
[3] test "$(grep -cF 'className="flex flex-col gap-1"' src/app/login/login-form.tsx)" = 2 && test "$(grep -cF 'className="flex flex-col gap-1"' src/app/register/register-form.tsx)" = 3
[3] test "$(grep -lF 'className="flex flex-col gap-4"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[3] test "$(grep -lF 'className="w-full cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[3] test "$(grep -lF 'role="alert" className="mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[3] test "$(grep -lF 'className="mt-6 text-sm text-gray-900"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[3] test "$(grep -lF 'className="rounded-sm text-gray-900 underline underline-offset-2 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && grep -qF "fetch('/api/auth/login'" src/app/login/login-form.tsx && grep -qF "window.location.assign('/')" src/app/login/login-form.tsx && grep -qF 'href="/register"' src/app/login/login-form.tsx && grep -qF 'autoComplete="current-password"' src/app/login/login-form.tsx && grep -qF "'Entrando' : 'Entrar'" src/app/login/login-form.tsx && grep -qF 'htmlFor="password"' src/app/login/login-form.tsx
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && grep -qF "fetch('/api/auth/register'" src/app/register/register-form.tsx && grep -qF "window.location.assign('/login')" src/app/register/register-form.tsx && grep -qF 'href="/login"' src/app/register/register-form.tsx && grep -qF 'minLength={8}' src/app/register/register-form.tsx && grep -qF 'autoComplete="new-password"' src/app/register/register-form.tsx && grep -qF "'Criando conta' : 'Criar conta'" src/app/register/register-form.tsx && grep -qF 'htmlFor="name"' src/app/register/register-form.tsx
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && test "$(grep -cF '<p key={index}>{message}</p>' src/app/login/login-form.tsx src/app/register/register-form.tsx | grep -c ':1$')" = 2
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && git diff --quiet origin/main -- src/lib src/app/api src/app/health vitest.config.ts
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && npm run build && grep -rlF 'max-w-md' .next/static --include='*.css' && grep -rlF 'bg-red-50' .next/static --include='*.css' && grep -rlF 'focus-visible' .next/static --include='*.css'
[3] grep -qF 'focus-visible:outline-blue-700' src/app/login/login-form.tsx && grep -qF 'focus-visible:outline-blue-700' src/app/register/register-form.tsx && npm test
[4] grep -E '^COPY .*postcss\.config\.mjs' Dockerfile
[4] test "$(grep -n 'postcss.config.mjs' Dockerfile | head -1 | cut -d: -f1)" -lt "$(grep -n 'RUN npm run build' Dockerfile | cut -d: -f1)"
[4] grep -qxF '!postcss.config.mjs' .dockerignore
[5] grep -E '^- Stack: .*Tailwind CSS v4' README.md
npm ci --no-audit --no-fund
npm run build
npm test
docker compose config -q
```
R1 é provado pelas linhas `[1]` de `npm pkg get` (versões fixas em `devDependencies`), por `npm ls` e por `npm ci`, que falha se o lock não estiver em sincronia. R2 pela linha `[1]` que importa `postcss.config.mjs` e exige `@tailwindcss/postcss` como único plugin, e pelo `npm run build`. R3 pelas linhas `[1]` sobre `globals.css` (import presente, sem seletor de elemento) e sobre o `className` do `body`. R4 pelas linhas `[2]` e `[3]` que exigem a mesma string de classes nas três telas e nos dois formulários, ; a linha `[3]` que busca as utilidades no CSS gerado em `.next/static` só prova que o Tailwind processa o build (a detecção automática do v4 também lê os `.md` de `docs/`), por isso ela vem guardada pela presença de `focus-visible:outline-blue-700` nos dois formulários. R5 pelas classes `w-full max-w-md` e `px-4` conferidas nas linhas `[2]`; a ausência de rolagem em 360 px e 1280 px é conferida no navegador na revisão (critério 5 da spec). R6 pela linha `[3]` do `role="alert"` com `bg-red-50`, `border-red-300` e `text-red-800` e pela linha que conta um `p` por mensagem em cada formulário. R7 pelas strings `BUTTON` (`disabled:cursor-not-allowed disabled:opacity-60`) e pelos `focus-visible:outline-*` em `INPUT`, `BUTTON` e `LINK`. R8 pela paleta fixa conferida nas linhas `[1]` a `[3]`, cujos pares de contraste estão listados no topo do plano. R9 pelas linhas `[2]` e `[3]` que procuram textos, `metadata`, atributos, `href`, `fetch`, `window.location.assign` e `redirect` inalterados, pelo `git diff --quiet` em código fora das telas e por `npm test`; os testes de `tests/integration/template-1/` rodam no gate. R10 pelas linhas `[4]` (cópia antes do build no `Dockerfile` e liberação no `.dockerignore`). R11 pela linha `[5]`.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | Revisão 1: linha `[3]` do CSS gerado guardada pelas classes nos formulários; passo 3 e texto de R4 explicam que a busca no CSS só prova o processamento do Tailwind. |

STATUS: READY
AREAS: package.json,package-lock.json,postcss.config.mjs,Dockerfile,.dockerignore,src/app/globals.css,src/app/layout.tsx,src/app/page.tsx,src/app/login/page.tsx,src/app/login/login-form.tsx,src/app/register/page.tsx,src/app/register/register-form.tsx,README.md

# Estilização das telas de login, cadastro e área protegida com Tailwind

> Issue #5: Estilizar as telas com Tailwind

## Resumo
- Integra o Tailwind CSS v4 ao build do Next.js do `web` pelo plugin PostCSS oficial.
- Substitui as regras de elemento escritas à mão em `src/app/globals.css` por classes utilitárias do Tailwind nas três telas (`/login`, `/register`, `/`).
- Aplica um padrão visual neutro e único (cartão centralizado, tipografia, campos, botão, link, alerta de erro), legível em 360 px e em desktop, com foco visível e contraste WCAG AA.
- Ajusta `Dockerfile` e `.dockerignore` para a imagem do Compose gerar o CSS do Tailwind no build.
- Não muda textos, atributos dos campos, links, redirecionamentos nem chamadas de autenticação.

## Contexto
- Stack (ver `README.md`): Next.js 16.5.1 (App Router), React 19, TypeScript 6, Vitest 5, Node 24. Não há `AGENTS.md` nem `CLAUDE.md` no repositório; a única spec anterior é `docs/specs/001-inicializa-o-do-projeto/spec.md`.
- `src/app/globals.css`: CSS base escrito à mão com seletores de elemento (`body`, `main`, `h1`, `form > div`, `label`, `input`, `button`, `button:disabled`); importado por `src/app/layout.tsx`, que renderiza `<html lang="pt-BR"><body>{children}</body></html>` sem classes.
- `src/app/login/page.tsx` e `src/app/register/page.tsx`: `<main>` com `<h1>` e o formulário cliente (`LoginForm` em `src/app/login/login-form.tsx`, `RegisterForm` em `src/app/register/register-form.tsx`). Cada formulário tem `<div>` por campo com `<label htmlFor>` e `<input>`, um `<button type="submit" disabled={pending}>` com texto alternado (`Entrar`/`Entrando`, `Criar conta`/`Criando conta`), um `<div role="alert">` com um `<p>` por mensagem de erro e um `<p><a href>` para a outra tela.
- `src/app/page.tsx`: área protegida (server component, `force-dynamic`), `<main>` com `<h1>Área protegida</h1>` e `<p>Olá, {user.name}</p>`; sem sessão redireciona para `/login`.
- Não há `postcss.config.*`, `tailwind.config.*` nem dependência de CSS no `package.json`. Versão atual no npm de `tailwindcss` e `@tailwindcss/postcss`: 4.3.5. O Tailwind v4 se configura no CSS (`@import "tailwindcss";`) e detecta as classes automaticamente nos arquivos do projeto, sem arquivo de configuração JS.
- `Dockerfile`: estágio `build` (`node:24-alpine`) copia só `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts` e `src`, roda `npm ci` (com devDependencies) e `npm run build`; o estágio final copia `.next/standalone` e `.next/static`. `.dockerignore` ignora tudo (`*`) e libera só esses arquivos. Um `postcss.config.mjs` novo precisa entrar nas duas listas.
- `vitest.config.ts`: ambiente `node`, inclui só `src/**/*.test.ts`; os testes existentes cobrem rotas de API e `src/lib/*`, nada de UI.
- `factory/checks/web.sh` (no workspace) roda `npm ci`, `npm run build`, `npm test` e `docker compose config -q`.
- Testes de contrato do workspace (`tests/integration/template-1/test_contract.py`) verificam, entre outros pontos, que `GET /login` e `GET /register` devolvem `200` com `<form` no HTML, que `GET /` com sessão contém o `name` do usuário e que essas páginas respondem em menos de 0,2 s após aquecimento.

## Requisitos
- R1: `tailwindcss` e `@tailwindcss/postcss` (versão fixa 4.3.5) e `postcss` (versão fixa, a atual estável no npm) estão em `devDependencies` do `package.json`, com `package-lock.json` atualizado por `npm install`.
- R2: Existe `postcss.config.mjs` na raiz que registra só o plugin `@tailwindcss/postcss`.
- R3: `src/app/globals.css` contém `@import "tailwindcss";` e nenhuma regra de seletor de elemento escrita à mão (as regras atuais de `body`, `main`, `h1`, `form > div`, `label`, `input`, `button` e `button:disabled` são removidas); estilos de base, se necessários, ficam no `className` de `src/app/layout.tsx`.
- R4: `/login`, `/register` e `/` usam classes utilitárias do Tailwind com o mesmo padrão visual: fundo neutro de página, conteúdo num cartão centralizado de largura máxima `max-w-md` com padding lateral, título, rótulos acima dos campos, campos de largura total, botão primário de largura total, link com sublinhado e espaçamento vertical consistente. O mesmo conjunto de classes é usado para o mesmo tipo de elemento nas três telas.
- R5: As telas não têm rolagem horizontal em largura de 360 px e continuam centralizadas e legíveis em desktop (1280 px ou mais).
- R6: O bloco de erro de login e de cadastro continua sendo o `<div role="alert">` com um `<p>` por mensagem, agora com fundo, borda e texto em tom de vermelho que o destacam do formulário.
- R7: O botão desabilitado durante o envio tem aparência visivelmente diferente (por exemplo, opacidade reduzida e `cursor-not-allowed`), e campos, botões e links mostram indicador de foco visível por teclado (`focus-visible:` com outline ou ring de cor sólida e contraste mínimo de 3:1 contra o fundo).
- R8: Texto normal e rótulos têm contraste de pelo menos 4,5:1 com o fundo; bordas de campos e o fundo do botão primário têm pelo menos 3:1 com o fundo ao redor; o texto do botão tem pelo menos 4,5:1 com o fundo do botão; o texto do alerta tem pelo menos 4,5:1 com o fundo do alerta.
- R9: Textos visíveis, `metadata.title`, atributos dos `<input>` (`id`, `name`, `type`, `autoComplete`, `required`, `minLength`), `htmlFor` dos rótulos, `href` dos links, os `fetch` para `/api/auth/login` e `/api/auth/register`, os `window.location.assign` e o `redirect('/login')` de `/` ficam iguais; as mudanças nos componentes se limitam a `className` e, se preciso, a elementos de layout sem texto (wrappers).
- R10: `Dockerfile` copia `postcss.config.mjs` para o estágio de build e `.dockerignore` o libera, de modo que a imagem do Compose sirva as telas estilizadas.
- R11: `README.md` cita o Tailwind CSS v4 na linha de stack.

## Critérios de aceite
1. (R1, R2) `cat package.json postcss.config.mjs` mostra `tailwindcss`, `@tailwindcss/postcss` e `postcss` em `devDependencies` com versões fixas (sem `^` ou `~`) e o plugin `@tailwindcss/postcss` registrado; `npm ci && npm run build` termina com sucesso.
2. (R3) `src/app/globals.css` contém `@import "tailwindcss";` e `grep -nE '^\s*(body|main|h1|form|label|input|button)\b' src/app/globals.css` não retorna nada.
3. (R1, R3, R4) Após `npm run build`, algum arquivo em `.next/static/**/*.css` contém regras de classes utilitárias usadas nos componentes (por exemplo, `grep -l 'max-w-md' .next/static -r` encontra um `.css`).
4. (R4) Lendo `src/app/login/page.tsx`, `src/app/register/page.tsx` e `src/app/page.tsx`, o `<main>`/cartão e o `<h1>` usam as mesmas classes nas três telas; em `login-form.tsx` e `register-form.tsx`, rótulos, campos, botão, link e alerta usam as mesmas classes entre si.
5. (R4, R5) Com `npm run build && npm start` (ou o stack do Compose), abrindo `/login` e `/register` no navegador com DevTools em 360 px de largura e em 1280 px: cartão centralizado, campos e botão em largura total do cartão, sem barra de rolagem horizontal (`document.documentElement.scrollWidth <= window.innerWidth` no console retorna `true`).
6. (R6) Em `/login`, enviar e-mail e senha inválidos (com a `api` no stack) ou com a `api` fora (mensagem de rede) mostra o bloco com `role="alert"` com fundo e borda vermelhos claros e texto vermelho escuro; o código ainda renderiza `<div role="alert">` com um `<p>` por mensagem nos dois formulários.
7. (R7) Navegando com Tab em `/login` e `/register`, cada campo, o botão e o link mostram contorno/anel de foco visível; durante o envio o botão aparece esmaecido e com cursor de bloqueio.
8. (R8) As cores escolhidas (listadas como pares texto/fundo no PR ou verificadas no DevTools, aba de contraste) atendem às razões de R8; por exemplo, texto `gray-900` sobre branco, borda de campo `gray-500` sobre branco, botão `gray-900` com texto branco e alerta `red-800` sobre `red-50`.
9. (R9) `git diff origin/main -- src/app` mostra só mudanças de `className` e wrappers sem texto: nenhum texto, `metadata`, atributo de `<input>`, `href`, `fetch`, `window.location.assign` ou `redirect` alterado; `npm test` passa sem alteração nos arquivos `*.test.ts`.
10. (R10) `grep postcss.config.mjs Dockerfile .dockerignore` mostra o arquivo copiado no estágio de build e liberado no `.dockerignore`; `docker compose up -d --build --wait` sobe o `web` e `/login` em `http://localhost:3001/login` aparece estilizado (HTML com `<link rel="stylesheet"` para um CSS em `/_next/static/` que responde `200`).
11. (R9) Os testes de `tests/integration/template-1/` do workspace passam sem alteração no gate.
12. (R11) `README.md` menciona Tailwind CSS v4 na linha "Stack".

## Fora de escopo
- Dark mode (issue própria).
- Logout (issue própria).
- Telas ou fluxos novos, biblioteca de componentes, identidade visual de marca (logo, fontes externas) e mudança de textos.
- Arquivo `tailwind.config.*`, tokens de tema customizados (`@theme`) e plugins do Tailwind.
- Alterações em rotas de API, `src/lib/*`, `compose.yaml`, workflow de CI e testes existentes.

## Premissas
- Tailwind v4 (4.3.5) com `@tailwindcss/postcss`: é a versão estável atual e a integração oficial com Next.js; dispensa arquivo de configuração JS, o que mantém a mudança mínima.
- Dependências do Tailwind em `devDependencies`: só são usadas no build; o estágio de build do Docker roda `npm ci` sem `NODE_ENV=production`, então elas são instaladas lá, e o estágio final usa só a saída standalone.
- Paleta neutra com as cores padrão do Tailwind (cinzas para texto, bordas e botão; vermelhos para erro) e fonte do sistema padrão do Tailwind: a issue pede visual neutro e exclui identidade de marca e fontes externas.
- Classes utilitárias direto no `className` de cada elemento, sem componentes compartilhados nem `@apply`: são cinco arquivos pequenos e "biblioteca de componentes" está fora de escopo; a consistência é verificada pelo uso das mesmas classes (critério 4).
- Sem testes automatizados novos: o Vitest roda em ambiente `node` só com `*.test.ts` e não há renderizador de DOM; o resultado é visual e a preservação de comportamento é coberta pelos testes existentes, pelos de integração e pela revisão do diff (critério 9).
- A área protegida `/` recebe o mesmo cartão das outras telas, sem conteúdo novo, porque não há logout nem outro conteúdo no escopo.

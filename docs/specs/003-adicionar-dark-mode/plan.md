# Plan: tema escuro com preferência do sistema e botão de alternância
De: `refine.md` e `spec.md` (issue #6 do `web`).
Alvo: `web` (jeferaupp/web), branch `factory/web-6-adicionar-dark-mode`.

Ambiente assumido: Linux/WSL2, Node 24 (npm 11), Docker Compose v2.20+.

Regras gerais para o builder:
- Todos os comandos rodam na raiz do repositório (o worktree). Antes do passo 1 (o worktree novo não tem `node_modules`), rode `npm ci --no-audit --no-fund`; a primeira linha `[1]` já faz isso. Ao fim de cada passo, rode as linhas `[N]` do bloco `validate` daquele passo e faça um commit só daquele passo.
- Sem dependência nova: `package.json` e `package-lock.json` não mudam. Não criar `tailwind.config.*`, bloco `@theme`, `@apply`, `@layer` nem plugin.
- Nas telas existentes (`src/app/page.tsx`, `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/login/login-form.tsx`, `src/app/register/register-form.tsx`) a única mudança permitida é acrescentar classes `dark:` ao FIM da string de `className` já existente, separadas por um espaço, na ordem da tabela abaixo. Não reordenar nem remover classes existentes, não mudar quebra de linha, textos, `metadata`, atributos dos `input`, `htmlFor`, `href`, `fetch`, `window.location.assign`, `redirect`, imports nem lógica. A prova remove todo token ` dark:` desses arquivos e exige que o resultado seja idêntico ao do merge-base com `origin/main` (`git merge-base HEAD origin/main`).
- `className` sempre como `className="classes"` (aspas duplas, sem template string, sem `clsx`): as linhas de prova procuram as strings literais.
- Não mexer em `src/lib/` (exceto os dois arquivos novos), `src/app/api/`, `src/app/health/`, arquivos `*.test.ts` existentes, `compose.yaml`, `Dockerfile`, `.dockerignore`, `.github/`, `next.config.ts`, `vitest.config.ts` nem `tsconfig.json`. Se o `next build` reescrever `tsconfig.json`, desfazer com `git checkout -- tsconfig.json`.

Tabela de classes. Cada string final é a string atual (herdada da spec 002) seguida do sufixo `dark:` indicado. O nome entre crases é o identificador usado no resto do plano:
- `BODY` (`body` de `src/app/layout.tsx`): `min-h-screen bg-gray-100 text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100`
- `CARD` (`div` do cartão nas três telas): `w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900`
- `TITLE` (`h1` das três telas): `mb-6 text-2xl font-semibold text-gray-900 dark:text-gray-100`
- `TEXT` (`p` de saudação de `src/app/page.tsx`): `text-base text-gray-900 dark:text-gray-100`
- `LABEL` (cada `label`): `text-sm font-medium text-gray-900 dark:text-gray-100`
- `INPUT` (cada `input`): `w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-950 dark:text-gray-100 dark:focus-visible:outline-blue-400`
- `BUTTON` (`button type="submit"`): `w-full cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-300 dark:focus-visible:outline-blue-400`
- `ALERT` (`div role="alert"`): `mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200`
- `LINKROW` (`p` que envolve o link): `mt-6 text-sm text-gray-900 dark:text-gray-100`
- `LINK` (`a`): `rounded-sm text-gray-900 underline underline-offset-2 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-gray-100 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400`
- `TOGGLE` (`button` de `src/app/theme-toggle.tsx`, novo): `fixed top-4 right-4 z-10 cursor-pointer rounded-md border border-gray-500 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800 dark:focus-visible:outline-blue-400`

Os `main`, `form`, `div` de campo e os `p` de mensagem do alerta não recebem classe `dark:` (não têm cor própria).

Contraste: razões calculadas pelo planejador em 08/12/2026 a partir dos valores `oklch` de `package/theme.css` do pacote `tailwindcss@4.3.5` (convertidos para sRGB, luminância relativa da WCAG 2.x). Todos os pares atendem a R7 com as strings acima. O builder não muda tons; se uma conferência no DevTools mostrar um par abaixo do mínimo, registrar em `build.md` e parar. Qualquer script auxiliar de conferência fica fora do repositório e nunca é commitado. A tabela abaixo vai, como está, no `pr-body.md` (critério 12 da spec):

| Tema | Par | Cores | Razão | Mínimo |
| --- | --- | --- | --- | --- |
| claro | texto da página sobre a página | `gray-900` #101828 / `gray-100` #f3f4f6 | 16,13:1 | 4,5:1 |
| claro | título, rótulo, saudação, link e texto do campo sobre cartão e campo | `gray-900` #101828 / `white` #ffffff | 17,75:1 | 4,5:1 |
| claro | link em `hover` sobre o cartão | `gray-700` #364153 / `white` #ffffff | 10,31:1 | 4,5:1 |
| claro | texto do botão primário, normal e `hover` | `white` / `gray-900` #101828 e `gray-700` #364153 | 17,75:1 e 10,31:1 | 4,5:1 |
| claro | texto do alerta | `red-800` #9f0712 / `red-50` #fef2f2 | 7,67:1 | 4,5:1 |
| claro | texto do botão de tema, normal e `hover` | `gray-900` / `white` e `gray-200` #e5e7eb | 17,75:1 e 14,35:1 | 4,5:1 |
| claro | borda do campo sobre o cartão | `gray-500` #6a7282 / `white` | 4,84:1 | 3:1 |
| claro | fundo do botão primário sobre o cartão | `gray-900` / `white` | 17,75:1 | 3:1 |
| claro | foco sobre o cartão e sobre a página | `blue-700` #1447e6 / `white` e `gray-100` | 6,82:1 e 6,20:1 | 3:1 |
| claro | borda do botão de tema sobre a página | `gray-500` / `gray-100` | 4,39:1 | 3:1 |
| escuro | texto da página sobre a página | `gray-100` #f3f4f6 / `gray-950` #030712 | 18,29:1 | 4,5:1 |
| escuro | título, rótulo, saudação e link sobre o cartão | `gray-100` / `gray-900` #101828 | 16,13:1 | 4,5:1 |
| escuro | link em `hover` sobre o cartão | `gray-300` #d1d5dc / `gray-900` | 12,06:1 | 4,5:1 |
| escuro | texto do campo sobre o campo | `gray-100` / `gray-950` | 18,29:1 | 4,5:1 |
| escuro | texto do botão primário, normal e `hover` | `gray-900` / `gray-100` e `gray-300` | 16,13:1 e 12,06:1 | 4,5:1 |
| escuro | texto do alerta | `red-200` #ffc9c9 / `red-950` #460809 | 11,14:1 | 4,5:1 |
| escuro | texto do botão de tema, normal e `hover` | `gray-100` / `gray-900` e `gray-800` #1e2939 | 16,13:1 e 13,35:1 | 4,5:1 |
| escuro | borda do campo sobre o cartão | `gray-400` #99a1af / `gray-900` | 6,82:1 | 3:1 |
| escuro | fundo do botão primário sobre o cartão | `gray-100` / `gray-900` | 16,13:1 | 3:1 |
| escuro | foco sobre o cartão e sobre a página | `blue-400` #51a2ff / `gray-900` e `gray-950` | 6,73:1 e 7,63:1 | 3:1 |
| escuro | borda do botão de tema sobre a página | `gray-400` / `gray-950` | 7,73:1 | 3:1 |

O botão desabilitado (`opacity-60`) é componente inativo e fica fora da exigência de contraste; a borda do alerta é decorativa (o fundo e o texto já identificam o alerta).

## Arquivos que mudam
- `src/lib/theme.ts` (novo)
- `src/lib/theme.test.ts` (novo)
- `src/app/globals.css`
- `src/app/layout.tsx`
- `src/app/theme-toggle.tsx` (novo)
- `src/app/page.tsx`
- `src/app/login/page.tsx`
- `src/app/register/page.tsx`
- `src/app/login/login-form.tsx`
- `src/app/register/register-form.tsx`
- `README.md`

## Ordem do trabalho
- [ ] 1. Criar a lógica de tema em `src/lib/theme.ts` com os testes em `src/lib/theme.test.ts` (R2, R10).
  - `src/lib/theme.ts` (sem `'use client'`, sem import de Node nem de React; precisa ser importável no servidor e no cliente) exporta:
    - `export const THEME_STORAGE_KEY = 'theme'`.
    - `export type Theme = 'light' | 'dark'`.
    - `export function resolveTheme(stored: string | null | undefined, prefersDark: boolean): Theme`: devolve `stored` quando ele é exatamente `'light'` ou `'dark'`; senão `'dark'` se `prefersDark` for `true` e `'light'` se for `false`. Função pura.
    - `export const themeInitScript: string`: código JavaScript em ES5 simples (sem `import`, sem arrow function, sem `let`/`const`) dentro de uma IIFE. Ele referencia só os identificadores livres `window` e `document`. Regra:
      - lê `window.localStorage.getItem(KEY)` dentro de um `try`/`catch` próprio; se lançar, trata como nada salvo;
      - calcula `prefersDark` com `window.matchMedia('(prefers-color-scheme: dark)').matches`, tratando ausência de `window.matchMedia` como `false`;
      - aplica a mesma regra de `resolveTheme` (valor salvo válido vence; senão o sistema);
      - chama `document.documentElement.classList.add('dark')` para escuro e `document.documentElement.classList.remove('dark')` para claro;
      - o corpo inteiro fica num `try`/`catch` externo vazio, para o script nunca lançar.
    - A chave entra na string por interpolação de `JSON.stringify(THEME_STORAGE_KEY)` num template literal, para não duplicar o valor. A string resultante contém literalmente `"theme"` e `prefers-color-scheme`.
    - Comentário curto em pt-BR explicando que o script roda no `head` antes da pintura e deve espelhar `resolveTheme`.
  - `src/lib/theme.test.ts` (Vitest, ambiente `node`, mesmo estilo de `src/lib/error-message.test.ts`: `describe`/`it`/`expect` importados de `vitest`, títulos de `it` em pt-BR):
    - `describe('resolveTheme')` com um `it` por caso: salvo `'dark'` com sistema claro dá `'dark'`; salvo `'light'` com sistema escuro dá `'light'`; `null` com sistema escuro dá `'dark'`; `null` com sistema claro dá `'light'`; valor inválido (`'blue'`) com sistema escuro dá `'dark'` e com sistema claro dá `'light'`.
    - `describe('themeInitScript')`: executa o script com `new Function('window', 'document', themeInitScript)` chamando a função com objetos simulados, sem tocar em globais. O `document` simulado tem `documentElement.classList` com `add`, `remove`, `toggle` e `contains` sobre um `Set` de strings. O `window` simulado tem `localStorage.getItem` (devolve o valor do caso ou lança `Error`) e `matchMedia(query)` (registra a query recebida e devolve `{ matches }`).
    - Casos do script, cada um começando com a classe no estado oposto ao esperado (para provar adição e remoção): salvo `'dark'` com sistema claro termina com `dark`; salvo `'light'` com sistema escuro termina sem `dark`; nada salvo com sistema escuro termina com `dark`; nada salvo com sistema claro termina sem `dark`; `getItem` que lança com sistema escuro termina com `dark` e com sistema claro termina sem `dark`, sem a chamada lançar. Um caso confere que `getItem` recebeu `'theme'` e `matchMedia` recebeu `'(prefers-color-scheme: dark)'`.
- [ ] 2. Ativar a variante `dark` por classe e aplicar o tema antes da pintura no root layout (R1, R3, R6).
  - `src/app/globals.css`: manter o comentário e a linha `@import "tailwindcss";`; logo abaixo, acrescentar um comentário curto em pt-BR e a linha exata `@custom-variant dark (&:where(.dark, .dark *));`.
  - `src/app/layout.tsx`:
    - importar `themeInitScript` de `'../lib/theme'`;
    - o `html` passa a ser `<html lang="pt-BR" suppressHydrationWarning>`, sem `className`;
    - como primeiro filho do `html`, um `<head>` contendo só um `<script dangerouslySetInnerHTML={{ __html: themeInitScript }} />` (script inline síncrono, sem `src`, sem `async`/`defer`, sem `next/script`); é a forma suportada pelo App Router para HTML no `head` do root layout, e o Next mescla o `metadata` nesse `head`;
    - o `body` recebe `className` igual a `BODY`;
    - `metadata` (`title: 'Web'`) e `import './globals.css'` ficam iguais.
  - Rodar `npm run build`. `/login` e `/register` são estáticas: o HTML gerado (`login.html` e `register.html` sob `.next/server`, normalmente em `.next/server/app/`) deve trazer o script com `prefers-color-scheme` antes de `<body` e o `html` sem classe `dark`. O CSS em `.next/static` passa a ter o seletor `:where(.dark, .dark *)` (a detecção automática do Tailwind lê as classes `dark:` do `layout.tsx`).
- [ ] 3. Criar o botão de tema e renderizá-lo uma vez no root layout (R4, R5, R7, R8).
  - `src/app/theme-toggle.tsx`: client component (`'use client'` na primeira linha), `export function ThemeToggle()`, importa `THEME_STORAGE_KEY` de `'../lib/theme'`. Sem `useState`/`useEffect`: o estado é a classe `dark` do `document.documentElement`.
    - Renderiza um único `<button type="button" className="TOGGLE" onClick={handleClick}>` (com a string `TOGGLE` da tabela), contendo dois `span`, nesta ordem: `<span className="dark:hidden">Ativar tema escuro</span>` e `<span className="hidden dark:inline">Ativar tema claro</span>`. Sem `aria-label` (o nome acessível vem do `span` visível; o oculto por `display: none` não entra no nome). Sem ícone.
    - `handleClick`: alterna com `document.documentElement.classList.toggle('dark')`, usa o booleano devolvido para decidir o valor, e grava `'dark'` ou `'light'` com `window.localStorage.setItem(THEME_STORAGE_KEY, valor)` dentro de `try`/`catch` vazio (o tema muda mesmo se gravar falhar). Nada de `location`, `router` nem `preventDefault`. Enter e Espaço funcionam por ser `button` nativo.
    - Comentário curto em pt-BR explicando por que o texto vem do CSS (o servidor não conhece o tema). Nenhum comentário do arquivo cita as palavras `location`, `useRouter`, `useState` ou `aria-label`, porque a prova do passo 3 busca esses termos no arquivo inteiro.
  - `src/app/layout.tsx`: importar `ThemeToggle` de `'./theme-toggle'` e renderizar `<ThemeToggle />` uma única vez dentro do `body`, depois de `{children}`. Nenhuma outra mudança.
  - Posição: `fixed top-4 right-4` fica fora do fluxo, então o `main` e o cartão não mudam; o cartão é centralizado verticalmente e começa abaixo do botão em telas de 360 x 640 px ou maiores.
- [ ] 4. Acrescentar as classes `dark:` às três telas e aos dois formulários (R6, R7, R8, R9).
  - `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/page.tsx`: `div` do cartão vira `CARD`, `h1` vira `TITLE`; em `src/app/page.tsx` o `p` de saudação vira `TEXT`.
  - `src/app/login/login-form.tsx` e `src/app/register/register-form.tsx`, a mesma regra nos dois: cada `label` vira `LABEL`, cada `input` vira `INPUT` (no `input` de senha do cadastro, que está em várias linhas, só a linha do `className` muda), o `button type="submit"` vira `BUTTON`, o `div role="alert"` vira `ALERT` (mantendo `role="alert" className=` na mesma linha), o `p` do link vira `LINKROW` e o `a` vira `LINK`.
  - Contagens esperadas: `INPUT` e `LABEL` 2 vezes em `login-form.tsx` e 3 em `register-form.tsx`; `BUTTON`, `ALERT`, `LINKROW` e `LINK` 1 vez em cada formulário; `CARD` e `TITLE` 1 vez em cada página.
  - Copiar a tabela de contraste do topo do plano para o `pr-body.md`. Rodar `npm run build` e `npm test` sem alterar nenhum `*.test.ts` existente.
- [ ] 5. Documentar o tema no README (R11).
  - Em `README.md`, logo depois da linha que começa com `- Páginas:`, acrescentar a linha exata: ``- Tema: claro ou escuro conforme o tema do sistema (`prefers-color-scheme`). O botão no canto da tela alterna entre claro e escuro, e a escolha fica salva no navegador (`localStorage`, chave `theme`).`` Nada mais muda no README.

## Riscos
- Passo 1: o script é uma string, então erro de sintaxe nele só aparece em execução; os testes de `themeInitScript` executam a string e pegam isso. A regra do script e a de `resolveTheme` podem divergir; os casos de teste são os mesmos nos dois `describe` para cobrir isso.
- Passo 2: o React 19 pode emitir no console de desenvolvimento um aviso sobre `script` renderizado por componente; ele não é erro de hidratação e não aparece no build de produção. Não trocar por `next/script` (`beforeInteractive` não garante execução antes da pintura). O `suppressHydrationWarning` vale só para atributos do próprio `html`.
- Passo 2: se o `next build` não gerar `login.html` sob `.next/server` (página deixou de ser estática), as linhas `[2]` falham; nesse caso conferir que nada no layout lê `cookies()`/`headers()`, porque o script não depende de dado de requisição.
- Passo 3: o botão fixo pode encostar no cartão em viewports muito baixas (altura menor que cerca de 560 px em `/register`); o critério 9 da spec usa 360 px de largura com altura padrão do DevTools, e a conferência visual fica na revisão do PR.
- Passo 4: `dark:hover:bg-gray-300` precisa vencer `hover:bg-gray-700` e `dark:focus-visible:outline-blue-400` precisa vencer `focus-visible:outline-blue-700`. A variante `@custom-variant` usa `:where`, sem especificidade extra, então quem decide é a ordem do CSS gerado, em que o Tailwind põe a variante `dark` depois de `hover` e `focus-visible`. Conferir no DevTools, no tema escuro, o `hover` do botão primário e o foco de um campo; se a variante clara vencer, registrar no PR e não mudar a estratégia sem consultar a spec.
- Passo 4: qualquer mudança acidental fora dos tokens `dark:` quebra a linha de prova que compara com o merge-base de `origin/main` e pode quebrar os testes de contrato do workspace (`tests/integration/template-1/`).

## Prova
```validate
[1] npm ci --no-audit --no-fund && test -f src/lib/theme.ts && test -f src/lib/theme.test.ts && npx vitest run src/lib/theme.test.ts
[1] grep -qF "THEME_STORAGE_KEY = 'theme'" src/lib/theme.ts && grep -qF 'export function resolveTheme' src/lib/theme.ts && grep -qF 'export const themeInitScript' src/lib/theme.ts
[1] grep -qF "describe('resolveTheme'" src/lib/theme.test.ts && grep -qF "describe('themeInitScript'" src/lib/theme.test.ts && grep -qF 'new Function' src/lib/theme.test.ts
[2] grep -qxF '@import "tailwindcss";' src/app/globals.css && grep -qxF '@custom-variant dark (&:where(.dark, .dark *));' src/app/globals.css
[2] grep -qF '<html lang="pt-BR" suppressHydrationWarning>' src/app/layout.tsx && grep -qF 'dangerouslySetInnerHTML={{ __html: themeInitScript }}' src/app/layout.tsx && grep -qF '<head>' src/app/layout.tsx
[2] grep -qF 'className="min-h-screen bg-gray-100 text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100"' src/app/layout.tsx && grep -qF "title: 'Web'" src/app/layout.tsx
[2] grep -qF '@custom-variant dark' src/app/globals.css && npm run build && grep -rlF 'where(.dark' .next/static --include='*.css'
[2] grep -qF 'suppressHydrationWarning' src/app/layout.tsx && npm run build && node -e "const fs=require('fs');for(const p of ['login','register']){const f=require('child_process').execSync('find .next/server -name '+p+'.html').toString().trim().split(String.fromCharCode(10))[0];if(!f)process.exit(1);const h=fs.readFileSync(f,'utf8');const s=h.indexOf('prefers-color-scheme'),b=h.indexOf('<body'),k=h.indexOf('\"theme\"');if(s<0||k<0||s>b||k>b||/<html[^>]*class=\"[^\"]*dark/.test(h))process.exit(1)}"
[3] grep -qF "'use client'" src/app/theme-toggle.tsx && grep -qF 'export function ThemeToggle' src/app/theme-toggle.tsx && grep -qF 'type="button"' src/app/theme-toggle.tsx && grep -qF 'THEME_STORAGE_KEY' src/app/theme-toggle.tsx
[3] grep -qF 'className="fixed top-4 right-4 z-10 cursor-pointer rounded-md border border-gray-500 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-900 dark:text-gray-100 dark:hover:bg-gray-800 dark:focus-visible:outline-blue-400"' src/app/theme-toggle.tsx
[3] grep -qF '<span className="dark:hidden">Ativar tema escuro</span>' src/app/theme-toggle.tsx && grep -qF '<span className="hidden dark:inline">Ativar tema claro</span>' src/app/theme-toggle.tsx && ! grep -qF 'aria-label' src/app/theme-toggle.tsx
[3] grep -qF "classList.toggle('dark')" src/app/theme-toggle.tsx && grep -qF 'localStorage.setItem(THEME_STORAGE_KEY' src/app/theme-toggle.tsx && ! grep -qE 'location|useRouter|useState' src/app/theme-toggle.tsx
[3] test "$(grep -rlF '<ThemeToggle' src/app | wc -l)" = 1 && test "$(grep -cF '<ThemeToggle />' src/app/layout.tsx)" = 1 && npm run build
[4] test "$(grep -lF 'className="w-full max-w-md rounded-lg border border-gray-300 bg-white p-6 shadow-sm dark:border-gray-700 dark:bg-gray-900"' src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx | wc -l)" = 3
[4] test "$(grep -lF 'className="mb-6 text-2xl font-semibold text-gray-900 dark:text-gray-100"' src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx | wc -l)" = 3 && grep -qF 'className="text-base text-gray-900 dark:text-gray-100"' src/app/page.tsx
[4] test "$(grep -cF 'className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-950 dark:text-gray-100 dark:focus-visible:outline-blue-400"' src/app/login/login-form.tsx)" = 2 && test "$(grep -cF 'className="w-full rounded-md border border-gray-500 bg-white px-3 py-2 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:border-gray-400 dark:bg-gray-950 dark:text-gray-100 dark:focus-visible:outline-blue-400"' src/app/register/register-form.tsx)" = 3
[4] test "$(grep -cF 'className="text-sm font-medium text-gray-900 dark:text-gray-100"' src/app/login/login-form.tsx)" = 2 && test "$(grep -cF 'className="text-sm font-medium text-gray-900 dark:text-gray-100"' src/app/register/register-form.tsx)" = 3
[4] test "$(grep -lF 'className="w-full cursor-pointer rounded-md bg-gray-900 px-4 py-2 text-base font-medium text-white hover:bg-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-gray-100 dark:text-gray-900 dark:hover:bg-gray-300 dark:focus-visible:outline-blue-400"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[4] test "$(grep -lF 'role="alert" className="mt-4 flex flex-col gap-1 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[4] test "$(grep -lF 'className="mt-6 text-sm text-gray-900 dark:text-gray-100"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2 && test "$(grep -lF 'className="rounded-sm text-gray-900 underline underline-offset-2 hover:text-gray-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:text-gray-100 dark:hover:text-gray-300 dark:focus-visible:outline-blue-400"' src/app/login/login-form.tsx src/app/register/register-form.tsx | wc -l)" = 2
[4] grep -qF 'dark:bg-red-950' src/app/login/login-form.tsx && ok=1 && for f in src/app/page.tsx src/app/login/page.tsx src/app/register/page.tsx src/app/login/login-form.tsx src/app/register/register-form.tsx; do t=$(mktemp); sed -E 's/ dark:[^ "]+//g' "$f" > "$t"; git show "$(git merge-base HEAD origin/main):$f" | cmp -s - "$t" || ok=0; rm -f "$t"; done; test "$ok" = 1
[4] grep -qF 'dark:bg-red-950' src/app/register/register-form.tsx && git diff --quiet "$(git merge-base HEAD origin/main)" -- src/app/api src/app/health src/lib/api.ts src/lib/error-message.ts src/lib/http.ts src/lib/messages.ts src/lib/session.ts vitest.config.ts package.json package-lock.json && test "$(git diff --name-only "$(git merge-base HEAD origin/main)" -- '*.test.ts')" = src/lib/theme.test.ts
[4] grep -qF 'dark:bg-red-950' src/app/login/login-form.tsx && npm run build && npm test
[5] grep -qF -e '- Tema: claro ou escuro conforme o tema do sistema (`prefers-color-scheme`).' README.md && grep -qF 'fica salva no navegador (`localStorage`, chave `theme`).' README.md
npm ci --no-audit --no-fund
npm run build
npm test
docker compose config -q
```
R1 é provado pelas linhas `[2]` que exigem `@import "tailwindcss";` e a linha exata de `@custom-variant` em `globals.css`, e pela busca de `where(.dark` no CSS gerado em `.next/static`. R2 pelas linhas `[1]` (exports de `src/lib/theme.ts` e execução de `src/lib/theme.test.ts`, que roda `resolveTheme` e a string `themeInitScript`). R3 pelas linhas `[2]` de `layout.tsx` (`suppressHydrationWarning`, `head` com `dangerouslySetInnerHTML`) e pela linha que lê o HTML estático de `/login` e `/register` e exige o script com `prefers-color-scheme` e `"theme"` antes de `<body`, sem classe `dark` fixa no `html`; a ausência de flash e de erro de hidratação é conferida no navegador (critérios 4 e 5 da spec). R4 pelas linhas `[3]` (botão `type="button"` com `fixed top-4 right-4`, `classList.toggle`, `setItem` na chave, sem navegação, renderizado uma única vez em `src/app`); persistência entre telas, abas e recarga, e a ausência de rolagem em 360 px, pelos critérios 6, 8 e 9 no navegador. R5 pela linha `[3]` dos dois `span` com `dark:hidden` e `hidden dark:inline` e sem `aria-label`, e pelo `focus-visible` em `TOGGLE`; o nome na árvore de acessibilidade pelo critério 6. R6 pela linha `[2]` de `BODY` e pelas linhas `[4]` que exigem as mesmas strings `dark:` nas três telas e nos dois formulários. R7 pela paleta fixa conferida nas linhas `[3]` e `[4]`, cujas razões estão calculadas na tabela do topo do plano e vão para o PR (critério 12). R8 pelas strings `BUTTON` (mantém `disabled:cursor-not-allowed disabled:opacity-60`) e pelos `dark:focus-visible:outline-blue-400` em `INPUT`, `BUTTON`, `LINK` e `TOGGLE`. R9 pela linha `[4]` que remove os tokens `dark:` das cinco telas e exige igualdade com o merge-base de `origin/main`, pela linha `[4]` de `git diff` em API, `src/lib` existente, `package.json` e testes existentes, e por `npm test`; os testes de `tests/integration/template-1/` rodam no gate. R10 pela linha `[1]` que executa `src/lib/theme.test.ts` e confere os dois `describe` e o uso de `new Function`. R11 pela linha `[5]`.

## Histórico
| Data | Autor | Alteração |
| --- | --- | --- |
| 08/12/2026 | agente | Rascunho do plano. |
| 08/12/2026 | agente | Rodada 2: `npm ci` antes do passo 1 e na primeira linha `[1]`; linhas `[4]` comparam com o merge-base de `origin/main`; comentários de `theme-toggle.tsx` sem os termos buscados por `! grep`. |

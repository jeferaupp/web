STATUS: READY
AREAS: src/app/globals.css,src/app/layout.tsx,src/app/page.tsx,src/app/login/page.tsx,src/app/login/login-form.tsx,src/app/register/page.tsx,src/app/register/register-form.tsx,src/app/theme-toggle.tsx,src/lib/theme.ts,src/lib/theme.test.ts,README.md

# Tema escuro com preferência do sistema e botão de alternância

> Issue #6: Adicionar dark mode

## Resumo
- Adiciona tema escuro a `/login`, `/register` e `/`, sobre a estilização Tailwind v4 feita em web#5.
- Sem escolha salva, o tema segue `prefers-color-scheme`. Um botão em todas as telas alterna entre claro e escuro, e a escolha fica em `localStorage`, com prioridade sobre o sistema.
- Um script inline no `<head>` aplica o tema antes da primeira pintura, para não aparecer o outro tema antes.
- As cores escuras usam variantes `dark:` do Tailwind, controladas pela classe `dark` no `<html>`, e mantêm contraste WCAG AA e foco visível.
- Fluxos de cadastro, login e sessão, textos e atributos existentes não mudam.

## Contexto
- Stack (ver `README.md`): Next.js 16.5.1 (App Router), React 19, TypeScript 6, Tailwind CSS 4.3.5 via `@tailwindcss/postcss`, Vitest 5, Node 24. O repo não tem `AGENTS.md` nem `CLAUDE.md`. Specs anteriores: `docs/specs/001-inicializa-o-do-projeto/` e `docs/specs/002-estilizar-as-telas-com/`. A 002 é a base visual desta.
- `src/app/globals.css` hoje contém só `@import "tailwindcss";`. Sem configuração, a variante `dark:` do Tailwind v4 segue `prefers-color-scheme` e não aceita uma escolha manual. Para isso, a variante precisa virar baseada em classe com `@custom-variant` no CSS.
- `src/app/layout.tsx` renderiza `<html lang="pt-BR"><body className="min-h-screen bg-gray-100 text-gray-900 antialiased">`. Não há `<head>` explícito nem componente compartilhado entre as telas.
- `src/app/login/page.tsx`, `src/app/register/page.tsx` e `src/app/page.tsx` (área protegida, server component `force-dynamic`) têm o mesmo `<main>` centralizado e o mesmo cartão (`rounded-lg border border-gray-300 bg-white p-6 shadow-sm`, `max-w-md`), com `<h1 className="... text-gray-900">`.
- `src/app/login/login-form.tsx` e `src/app/register/register-form.tsx` são client components. Usam as mesmas classes para:
  - rótulos: `text-gray-900`
  - campos: `border-gray-500 bg-white text-gray-900`
  - botão primário: `bg-gray-900 text-white hover:bg-gray-700 disabled:opacity-60 disabled:cursor-not-allowed`
  - link: `text-gray-900 underline hover:text-gray-700`
  - alerta `role="alert"`: `border-red-300 bg-red-50 text-red-800`
  - foco: `focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700`

  O `outline-blue-700` não tem contraste suficiente sobre fundo escuro.
- `vitest.config.ts` roda em ambiente `node` e inclui só `src/**/*.test.ts`. Os testes existentes ficam junto do código em `src/lib/*.test.ts` e `src/app/**/route.test.ts`. Não há renderizador de DOM, então lógica pura em `src/lib/` é o que dá para testar.
- `next.config.ts` não define Content-Security-Policy, então um script inline no `<head>` não é bloqueado.
- Os testes de contrato do workspace (`tests/integration/template-1/test_contract.py`) só exigem `<form` no HTML de `/login` e `/register`, o nome do usuário em `/`, redirecionamentos e resposta em menos de 0,2 s. Nenhum deles inspeciona `<html>`, classes ou scripts.

## Requisitos
- R1: `src/app/globals.css` declara a variante `dark` baseada na classe `dark` de um ancestral (Tailwind v4: `@custom-variant dark (&:where(.dark, .dark *));`, confirmada na documentação da versão 4.3), mantendo `@import "tailwindcss";`.
- R2: Existe `src/lib/theme.ts` com:
  - a chave de `localStorage` (`THEME_STORAGE_KEY = 'theme'`, valores `'light'` e `'dark'`);
  - uma função pura `resolveTheme(stored, prefersDark)`. Ela devolve o valor salvo quando é `'light'` ou `'dark'`, e senão `'dark'` se `prefersDark` for verdadeiro e `'light'` se não for;
  - o código do script de inicialização exportado como string (`themeInitScript`). O script lê a chave, consulta `matchMedia('(prefers-color-scheme: dark)')`, aplica a mesma regra e adiciona ou remove a classe `dark` em `document.documentElement`. Se ler o `localStorage` lançar exceção, o script segue a preferência do sistema e não quebra a página.
- R3: `src/app/layout.tsx` injeta `themeInitScript` como script inline síncrono no `<head>` do HTML, executado antes da pintura do `<body>`, na forma suportada pelo Next.js 16 para o root layout. O `<html>` recebe `suppressHydrationWarning`, porque a classe `dark` difere do HTML do servidor.
- R4: Existe o client component `src/app/theme-toggle.tsx`, renderizado uma única vez em `src/app/layout.tsx`, de modo que aparece em `/login`, `/register` e `/`.
  - É um `<button type="button">` posicionado fixo num canto da tela (por exemplo, `fixed top-4 right-4`), fora do cartão. O layout do cartão não muda, e o botão não sobrepõe o cartão nem gera rolagem horizontal em 360 px.
  - Ao clicar (ou ao usar Enter/Espaço), alterna a classe `dark` em `document.documentElement` e grava `'light'` ou `'dark'` em `localStorage` na chave `THEME_STORAGE_KEY`. Não recarrega a página nem navega, de modo que o que foi digitado nos formulários é preservado. Se gravar no `localStorage` lançar exceção, o tema muda mesmo assim.
- R5: O botão de tema tem nome acessível que diz a ação, "Ativar tema escuro" no tema claro e "Ativar tema claro" no tema escuro, sem divergência de hidratação. Para isso, o texto vem do CSS, com dois `<span>` alternados por `dark:hidden` e `hidden dark:inline` (visíveis ou `sr-only` com ícone ao lado, a critério do builder), e não de estado React calculado no servidor. O botão tem foco visível nos dois temas.
- R6: No tema escuro, `/login`, `/register` e `/` têm fundo escuro e texto claro, com o mesmo layout do tema claro. As mudanças nas telas são só classes `dark:` acrescentadas às existentes, aplicadas com o mesmo conjunto de classes ao mesmo tipo de elemento nas três telas e nos dois formulários. Cobrem:
  - o `body` em `layout.tsx`;
  - o cartão e o `<h1>`;
  - o parágrafo de `/`;
  - rótulos, campos, botão primário (incluindo `hover` e `disabled`), link e alerta `role="alert"`;
  - a cor do contorno de foco (`dark:focus-visible:outline-...`).
- R7: Nos dois temas:
  - texto normal, rótulos, texto dos campos, texto do link, texto do botão e texto do alerta têm contraste de pelo menos 4,5:1 com o fundo imediato;
  - bordas dos campos, fundo do botão primário e contorno de foco têm pelo menos 3:1 com o fundo ao redor (cartão);
  - o botão de tema atende às mesmas razões contra o fundo da página.

  Sugestão de partida para o escuro, a ser verificada pelo builder, que não deve repetir razões de memória:
  - página `gray-950`; cartão `gray-900` com borda `gray-700`;
  - texto `gray-100`;
  - campo `bg-gray-950`, borda `gray-400`, texto `gray-100`;
  - botão `bg-gray-100`, texto `gray-900`, hover `gray-300`;
  - link `gray-100`;
  - alerta `bg-red-950`, borda `red-800`, texto `red-200`;
  - foco `blue-400`.
- R8: Nos dois temas, o botão desabilitado durante o envio continua visivelmente diferente (esmaecido e com `cursor-not-allowed`), e o foco por teclado é visível em campos, botões e links.
- R9: Ficam iguais:
  - textos visíveis existentes e `metadata`;
  - atributos dos `<input>`, `htmlFor` e `href`;
  - os `fetch` para `/api/auth/login` e `/api/auth/register`, os `window.location.assign` e o `redirect('/login')` de `/`.

  Os arquivos `*.test.ts` existentes não são alterados. Fora do novo `theme-toggle.tsx`, as mudanças em `src/app` se limitam a classes `dark:` em `className` e, em `layout.tsx`, ao script, ao `suppressHydrationWarning` e à inserção do botão.
- R10: Existe `src/lib/theme.test.ts` (Vitest, ambiente `node`). Ele cobre `resolveTheme` nos casos: salvo `'dark'` com sistema claro, salvo `'light'` com sistema escuro, nada salvo com sistema escuro, nada salvo com sistema claro e valor salvo inválido. Também executa `themeInitScript` com `document`, `localStorage` e `matchMedia` simulados e verifica que a classe `dark` é adicionada ou removida conforme a regra, incluindo quando `localStorage.getItem` lança exceção.
- R11: `README.md` tem uma linha dizendo que as telas seguem o tema do sistema, que há um botão para alternar entre claro e escuro e que a escolha fica salva no navegador (`localStorage`, chave `theme`).

## Critérios de aceite
1. (R1) `grep -n "custom-variant dark" src/app/globals.css` mostra a variante baseada na classe `dark`. Depois de `npm run build`, algum `.css` em `.next/static` contém regras com `.dark`: `grep -rl '\.dark' .next/static --include=*.css` encontra um arquivo.
2. (R2, R10) `npm test` passa, e `src/lib/theme.test.ts` existe com os casos de R10, incluindo a execução de `themeInitScript` com objetos simulados.
3. (R3) Com `npm run build && npm start` (ou o stack do Compose, `http://localhost:3001`), `curl -s http://localhost:3000/login` mostra, dentro de `<head>`, um `<script>` inline com a lógica do tema (leitura da chave `theme` e `prefers-color-scheme`) antes do conteúdo de `<body>`. O `<html>` do servidor não traz a classe `dark` fixa.
4. (R2, R3) No navegador, em `/login` e `/register` sem valor salvo (`localStorage.removeItem('theme')`), mudar em DevTools > Rendering > "Emulate CSS media feature prefers-color-scheme" para `dark` e recarregar mostra o tema escuro, e `light` mostra o claro.
5. (R3) Com `localStorage.setItem('theme','dark')` e o sistema emulado como `light`, recarregar `/login` com throttling de rede "Slow 4G" nunca mostra o tema claro, e o inverso (`'light'` com sistema `dark`) nunca mostra o escuro. O console não mostra erro de hidratação.
6. (R4, R5) Em `/login`, `/register` e `/`, há um botão no canto da tela, fora do cartão. Usando a árvore de acessibilidade do DevTools, o nome dele é "Ativar tema escuro" no tema claro e "Ativar tema claro" no tema escuro. Clicar troca o tema na hora, sem recarregar: a aba Network não mostra nova navegação, e texto digitado nos campos antes do clique continua lá.
7. (R4, R5) Navegando com Tab até o botão de tema, ele mostra foco visível, e Enter ou Espaço alterna o tema.
8. (R4) Depois de escolher o escuro pelo botão com o sistema emulado como `light`, o tema escuro continua ao recarregar, ao ir de `/login` para `/register` pelo link e ao abrir `/login` em nova aba. `localStorage.getItem('theme')` retorna `'dark'`. Escolher o claro com o sistema emulado como `dark` tem o comportamento inverso.
9. (R4, R6) Com DevTools em 360 px e em 1280 px, nos dois temas, `/login` e `/register` mantêm o cartão centralizado com a mesma disposição do tema claro. O botão de tema não cobre o cartão, e `document.documentElement.scrollWidth <= window.innerWidth` retorna `true`.
10. (R6) No tema escuro, `/login`, `/register` e `/` (com sessão) mostram fundo de página e cartão escuros e título, rótulos, campos, link e texto claros. Lendo os dois formulários e as três páginas, o mesmo tipo de elemento usa as mesmas classes `dark:`.
11. (R6, R7) No tema escuro, enviar login inválido em `/login` (com a `api` no stack) ou com a `api` fora (mensagem de rede) mostra o alerta `role="alert"` em tom de vermelho escuro com texto claro e legível.
12. (R7) O PR lista os pares de cor (texto/fundo, borda/fundo, foco/fundo) dos dois temas com a razão de contraste de cada um, inclusive o botão de tema e o alerta. Todos atendem a R7, o que se confere com a aba de contraste do DevTools ou uma calculadora WCAG.
13. (R8) Nos dois temas, navegando com Tab em `/login` e `/register`, cada campo, o botão primário, o link e o botão de tema mostram contorno de foco visível. Durante o envio, o botão primário aparece esmaecido e com cursor de bloqueio.
14. (R9) `git diff origin/main -- src/app` mostra:
    - nos arquivos existentes, só acréscimos de classes `dark:`;
    - em `layout.tsx`, além disso, só o script, `suppressHydrationWarning` e o `<ThemeToggle />`;
    - o novo `src/app/theme-toggle.tsx`.

    Nenhum texto existente, `metadata`, atributo de `<input>`, `href`, `fetch`, `window.location.assign` ou `redirect` foi alterado, e `git diff origin/main --stat -- '*.test.ts'` só lista `src/lib/theme.test.ts`.
15. (R9) Os testes de `tests/integration/template-1/` do workspace passam sem alteração no gate.
16. (R11) `README.md` contém a linha sobre tema do sistema, botão de alternância e escolha salva em `localStorage` (chave `theme`).

## Fora de escopo
- Estilização base com Tailwind (feita em web#5).
- Salvar a preferência na conta do usuário ou qualquer mudança na `api`.
- Opção de voltar a seguir o sistema depois de uma escolha no botão (o botão tem só dois estados).
- Telas ou fluxos novos além do botão de tema, identidade visual de marca, fontes ou ícones externos.
- Dependências novas (por exemplo, `next-themes`), `tailwind.config.*`, tokens `@theme` e plugins do Tailwind.
- Alterações em rotas de API, `src/lib/*` existentes, `compose.yaml`, `Dockerfile`, workflow de CI e testes existentes.

## Premissas
- **Classe `dark` no `<html>` com `@custom-variant`, em vez da variante padrão por media query.** A escolha do botão precisa ter prioridade sobre o sistema, e a variante padrão do Tailwind v4 só segue `prefers-color-scheme`.
- **Script inline síncrono no `<head>`.** É a única forma de aplicar o tema antes da primeira pintura (critério 5 do refine) sem mudar a renderização do servidor, que não conhece o `localStorage`.
- **Sem dependência nova.** A lógica cabe em poucas linhas, e não adicionar dependência mantém `package.json` e `package-lock.json` fora da mudança.
- **Chave `theme` com valores `'light'`/`'dark'`.** É simples e legível no DevTools. Valor ausente ou inválido segue o sistema.
- **Nome acessível do botão vindo do CSS (`dark:hidden` / `hidden dark:inline`).** O servidor não sabe o tema, então um rótulo calculado em estado React divergiria na hidratação ou piscaria. O texto descreve a ação ("Ativar tema escuro" / "Ativar tema claro").
- **Botão fixo no canto, renderizado no `layout.tsx`.** Aparece nas três telas com um único ponto de código e não altera o layout do cartão, que o refine exige igual ao do tema claro.
- **Sem acompanhamento ao vivo.** Não há ouvinte de mudança da preferência do sistema durante a sessão nem sincronização ao vivo entre abas abertas (evento `storage`). O refine pede que a escolha valha após recarregar e em nova aba, o que a leitura no carregamento já cobre.
- **Falha do `localStorage` não quebra a página.** Se ele lançar exceção (por exemplo, armazenamento bloqueado), o tema segue o sistema e o botão ainda alterna na sessão atual. Isso evita quebrar as telas por um recurso opcional.
- **Paleta escura com as cores padrão do Tailwind (cinzas e vermelhos), no mesmo tom neutro da 002.** Identidade visual de marca está fora de escopo.
- **Testes automatizados só para `src/lib/theme.ts`.** O Vitest roda em ambiente `node` sem DOM. O comportamento visual e de interação é verificado pelos critérios manuais, e a preservação dos fluxos pelos testes existentes e de integração.

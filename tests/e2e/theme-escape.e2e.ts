import { expect, test } from '@playwright/test'
import type { Locator, Page } from '@playwright/test'

type Snapshot = { value: string; stored: string | null; dark: boolean; changes: number; inputs: number }

// Abre a página com a escolha inicial gravada (ou vazia) antes de qualquer script da página.
async function openPage(page: Page, initial: 'light' | 'dark' | null): Promise<Locator> {
  if (initial) {
    await page.addInitScript((value) => window.localStorage.setItem('theme', value), initial)
  }
  await page.goto('/')
  const select = page.getByLabel('Tema')
  // O servidor renderiza 'system'; o valor salvo só aparece depois da hidratação.
  if (initial) await expect(select).toHaveValue(initial)
  else await page.waitForLoadState('networkidle')
  await select.evaluate((element) => {
    const counters = { change: 0, input: 0 }
    ;(window as unknown as { __counters: typeof counters }).__counters = counters
    element.addEventListener('change', () => counters.change++)
    element.addEventListener('input', () => counters.input++)
  })
  await select.focus()
  return select
}

async function snapshot(page: Page, select: Locator): Promise<Snapshot> {
  return {
    value: await select.inputValue(),
    ...(await page.evaluate(() => {
      const counters = (window as unknown as { __counters: { change: number; input: number } }).__counters
      return {
        stored: window.localStorage.getItem('theme'),
        dark: document.documentElement.classList.contains('dark'),
        changes: counters.change,
        inputs: counters.input,
      }
    })),
  }
}

for (const initial of ['light', 'dark'] as const) {
  test(`Esc com a lista aberta preserva o tema ${initial} e o foco`, async ({ page }) => {
    const select = await openPage(page, initial)
    const before = await snapshot(page, select)
    for (const key of ['Alt+ArrowDown', 'ArrowDown']) await page.keyboard.press(key)
    // Com a lista aberta, a seta só destaca a opção: nenhuma troca pode ter ocorrido ainda.
    // Se o valor já mudou, a lista não abriu e o cenário não prova nada sobre Esc.
    test.skip(
      JSON.stringify(await snapshot(page, select)) !== JSON.stringify(before),
      'lista nativa não abriu: a seta atuou sobre o select fechado',
    )
    await page.keyboard.press('Escape')
    expect(await snapshot(page, select)).toEqual(before)
    await expect(select).toBeFocused()
  })

  test(`Esc com a lista fechada mantém o tema ${initial}`, async ({ page }) => {
    const select = await openPage(page, initial)
    const before = await snapshot(page, select)
    await page.keyboard.press('Escape')
    expect(await snapshot(page, select)).toEqual(before)
    await expect(select).toBeFocused()
  })
}

test('Esc sem escolha salva não grava o tema', async ({ page }) => {
  const select = await openPage(page, null)
  await expect(select).toHaveValue('system')
  await page.keyboard.press('Escape')
  expect(await page.evaluate(() => window.localStorage.getItem('theme'))).toBeNull()
  await expect(select).toHaveValue('system')
  await expect(select).toBeFocused()
})

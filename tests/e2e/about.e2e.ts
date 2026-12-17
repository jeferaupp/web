import { expect, test } from '@playwright/test'

// Textos literais de propósito: o e2e detecta regressões de conteúdo.
const TITLE = 'Sobre o projeto'
const BODY = 'Esta aplicação é uma demonstração, criada apenas para fins de exemplo. Nenhum dado real é usado.'
const BACK = 'Voltar para o login'

test('/sobre responde 200 com título, texto e link visíveis', async ({ page }) => {
  const response = await page.goto('/sobre')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
  await expect(page).toHaveTitle(TITLE)
  await expect(page.getByText(BODY)).toBeVisible()
})

test('clique em "Voltar para o login" leva a /login', async ({ page }) => {
  await page.goto('/sobre')
  await page.getByRole('link', { name: BACK }).click()
  await expect(page).toHaveURL(/\/login$/)
})

test('layout em 360 px não tem rolagem horizontal e o link continua clicável', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto('/sobre')
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
  await expect(page.getByText(BODY)).toBeVisible()
  const link = page.getByRole('link', { name: BACK })
  await expect(link).toBeVisible()
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
  )
  expect(overflow).toBe(true)
  await link.click()
  await expect(page).toHaveURL(/\/login$/)
})

test('tema escuro mantém o conteúdo visível', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('theme', 'dark'))
  await page.goto('/sobre')
  await expect(page.getByRole('heading', { level: 1, name: TITLE })).toBeVisible()
  await expect(page.getByText(BODY)).toBeVisible()
})

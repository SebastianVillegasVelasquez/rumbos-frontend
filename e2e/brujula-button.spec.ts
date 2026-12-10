import { expect, test, type Page } from '@playwright/test'
import { app, menuButton, openMenu } from './support.ts'

// "Brújula" against the mock host, which plays contract v5.14: it announces
// capabilities.brujula only when asked to, and answers brujula-open with brujula-closed.

const open = async (page: Page, brujula: 'on' | 'off') => {
  await page.goto('/mock-host/index.html')
  await page.locator('label:has-text("brujula capability") select').selectOption(brujula)
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  await level.click()
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await app(page).getByRole('button', { name: 'Omitir' }).click()
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
}

test.describe('Brújula', () => {
  test('asks the host to open it, with no payload, and takes focus back when it closes', async ({
    page,
  }) => {
    await open(page, 'on')
    await openMenu(page)
    const button = app(page).getByRole('button', { name: 'Brújula', exact: true })
    await expect(button).toBeVisible()
    await expect(button).toHaveAccessibleDescription(
      'Pregunta a Brújula por cursos y temas de la plataforma.'
    )
    await expect(async () => {
      await button.press('Enter', { timeout: 2000 })
      await expect(page.locator('#log')).toContainText('app→host rumbos:brujula-open', {
        timeout: 1500,
      })
      await expect(menuButton(page)).toBeFocused({ timeout: 1500 })
      await openMenu(page)
    }).toPass({ timeout: 15000 })
    await expect(page.locator('#log')).not.toContainText(/rumbos:brujula-open\s+\w+=/)
  })

  test('shows no button when the host does not announce Brújula', async ({ page }) => {
    await open(page, 'off')
    await openMenu(page)
    await expect(app(page).getByRole('button', { name: 'Misiones', exact: true })).toBeVisible()
    await expect(app(page).getByRole('button', { name: 'Brújula', exact: true })).toHaveCount(0)
  })
})

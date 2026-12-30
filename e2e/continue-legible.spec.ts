import { expect, test } from '@playwright/test'
import { app, skipTour } from './support.ts'

// The controls of the map fade while nobody touches anything. "Continuar" is the way forward,
// so it stays whole.
test('the continue button does not fade with the other controls', async ({ page }) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const welcome = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await welcome.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).locator('[data-hud-dim="true"]')).toBeVisible({ timeout: 10_000 })
  await expect(app(page).locator('.hud-dimmable').last()).toHaveCSS('opacity', '0.45')
  await expect(app(page).locator('[data-tour="next"]')).toHaveCSS('opacity', '1')
})

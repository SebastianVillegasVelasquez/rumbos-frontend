import { expect, test } from '@playwright/test'
import { app, skipTour } from './support.ts'

// Konva is loaded shape by shape (src/lib/konva.ts). A shape left out is drawn as an empty
// group and only says so in the console: the map must draw without that warning.
test('the map draws with only the registered Konva shapes', async ({ page }, testInfo) => {
  const complaints: string[] = []
  page.on('console', (message) => {
    if (/konva/i.test(message.text())) complaints.push(message.text())
  })
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click({ timeout: 20_000 })
  const welcome = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await welcome.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).locator('canvas').first()).toBeVisible({ timeout: 20_000 })
  await page.waitForTimeout(2000)
  await page.screenshot({ path: testInfo.outputPath('map.png') })
  expect(complaints).toEqual([])
})

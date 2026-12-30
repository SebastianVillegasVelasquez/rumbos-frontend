import { expect, test } from '@playwright/test'
import { app, skipTour } from './support.ts'

test('a phone held upright: whole map on demand and a rotate hint that stays dismissed', async ({
  page,
}) => {
  await page.goto('/mock-host/index.html')
  await page.locator('label:has-text("frame") select').first().selectOption('phone')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)

  const open = async () => {
    await page.getByRole('button', { name: '(Re)load app' }).click()
    await app(page).getByRole('button', { name: /^1/ }).first().click()
    const welcome = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
    await welcome.getByRole('button', { name: 'Cerrar' }).first().click()
    await skipTour(page)
  }

  await open()
  const hint = app(page).getByText('Gira tu teléfono para ver el mapa completo.')
  await expect(hint).toBeVisible()
  // The zoom, at the right edge, leaves the hint and its close button alone.
  const zoom = (await app(page).getByRole('group', { name: 'Tamaño del mapa' }).boundingBox())!
  const close = (await app(page).getByRole('button', { name: 'Cerrar aviso' }).boundingBox())!
  expect(close.x + close.width).toBeLessThanOrEqual(zoom.x)
  await app(page).getByRole('button', { name: 'Ver todo el mapa' }).click()
  await expect(app(page).getByRole('button', { name: 'Volver a mi parada' })).toBeVisible()
  await app(page).getByRole('button', { name: 'Cerrar aviso' }).click()
  await expect(hint).toBeHidden()

  // Reloading reopens the same map: the dismissed hint stays away.
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await expect(app(page).getByRole('button', { name: 'Ver todo el mapa' })).toBeVisible()
  await expect(hint).toBeHidden()
})

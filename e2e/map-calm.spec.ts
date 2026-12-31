import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize, skipTour } from './support.ts'

// What the student can stop: the animations, from the settings, and the note over a locked stop,
// with Escape.

const open = async (page: Page, level = /^1/) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(`${base}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: level }).first().click()
  await setFrameSize(page, 1366, 768)
  await app(page)
    .getByRole('dialog', { name: 'Bienvenida al curso' })
    .getByRole('button', { name: 'Cerrar' })
    .first()
    .click({ timeout: 4_000 })
    .catch(() => undefined)
  await skipTour(page)
  await expect(stops(page).first()).toBeAttached({ timeout: 30_000 })
}
const stops = (page: Page) =>
  app(page).getByRole('list', { name: 'Paradas del mapa' }).getByRole('button')

// Whether the drawn map changes by itself in a second.
const moves = (page: Page) =>
  app(page)
    .locator('body')
    .evaluate(async () => {
      const drawn = () =>
        [...document.querySelectorAll('canvas')].map((one) => one.toDataURL()).join()
      const before = drawn()
      await new Promise((done) => setTimeout(done, 1_000))
      return drawn() !== before
    })
const endless = (page: Page) =>
  app(page)
    .locator('body')
    .evaluate(
      () =>
        document
          .getAnimations()
          .filter((one) => one.effect?.getComputedTiming().endTime === Infinity).length
    )

test('the animations stop from the settings, and stay stopped', async ({ page }) => {
  await open(page)
  expect(await moves(page)).toBe(true)

  await app(page).getByRole('button', { name: 'Menú del mapa' }).click()
  const menu = app(page).getByRole('group', { name: 'Menú del mapa' })
  await menu.getByRole('button', { name: 'Ajustes', exact: true }).click()
  const pause = menu.getByRole('switch', { name: 'Pausar animaciones' })
  await expect(pause).not.toBeChecked()
  await pause.click()
  await expect(pause).toBeChecked()
  await expect.poll(() => moves(page)).toBe(false)
  expect(await endless(page)).toBe(0)

  // The app comes back to the map it was on.
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await expect(app(page).getByRole('button', { name: 'Menú del mapa' })).toBeVisible({
    timeout: 30_000,
  })
  await skipTour(page)
  await expect.poll(() => moves(page)).toBe(false)

  await app(page).getByRole('button', { name: 'Menú del mapa' }).click()
  await menu.getByRole('button', { name: 'Ajustes', exact: true }).click()
  await pause.click()
  await expect.poll(() => moves(page)).toBe(true)
})

test('Escape closes the note of a stop until it is pointed at again', async ({ page }) => {
  await open(page, /^2/)
  const note = app(page).getByRole('tooltip')
  const locked = stops(page).nth(2)
  await app(page)
    .getByRole('group', { name: /^Mapa de / })
    .focus()
  await expect(async () => {
    await page.keyboard.press('Tab')
    await expect(locked).toBeFocused({ timeout: 100 })
  }).toPass()
  await expect(note).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(note).toHaveCount(0)
  await expect(locked).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(locked).not.toBeFocused()
  await page.keyboard.press('Tab')
  await expect(note).toBeVisible()
  await locked.blur()
  await expect(note).toHaveCount(0)

  // With the mouse.
  const at = await app(page)
    .locator('body')
    .evaluate(async () => {
      const url = '/src/domains/course-map/index.ts'
      const { getBubbleLayout } = await import(/* @vite-ignore */ url)
      const { container, spots } = getBubbleLayout()
      const box = container.getBoundingClientRect()
      const spot = spots[2]
      return { x: box.left + spot.x, y: box.top + spot.y }
    })
  const frame = (await page.locator('#frame-wrap iframe').boundingBox())!
  await page.mouse.move(frame.x + at.x, frame.y + at.y, { steps: 4 })
  await expect(note).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(note).toHaveCount(0)
  await page.mouse.move(frame.x + at.x, frame.y + at.y - 200, { steps: 4 })
  await page.mouse.move(frame.x + at.x, frame.y + at.y, { steps: 4 })
  await expect(note).toBeVisible()
})

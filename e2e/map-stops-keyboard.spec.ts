import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize, skipTour } from './support.ts'

// The stops drawn on the map, with the keyboard and for a screen reader: a real button over each
// one the map shows, with the rules of the mouse, and nothing new for who uses the mouse.

const open = async (page: Page, size: [number, number], level = /^1/) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(`${base}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: level }).first().click()
  await setFrameSize(page, ...size)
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
const labels = (page: Page) =>
  stops(page).evaluateAll((all) => all.map((stop) => stop.getAttribute('aria-label')))
const drawn = (page: Page) =>
  app(page)
    .locator('body')
    .evaluate(async () => {
      const url = '/src/domains/course-map/index.ts'
      const { getBubbleLayout } = await import(/* @vite-ignore */ url)
      const { container, spots } = getBubbleLayout()
      const box = container.getBoundingClientRect()
      return spots.map((spot: { x: number; y: number }) => {
        const [x, y] = [box.left + spot.x, box.top + spot.y]
        return { x, y, under: document.elementFromPoint(x, y)?.tagName ?? null }
      })
    })
// From the map itself, the way the keyboard gets to its stops.
const tabTo = async (page: Page, name: string) => {
  await app(page)
    .getByRole('group', { name: /^Mapa de / })
    .focus()
  const stop = stops(page).and(app(page).getByRole('button', { name, exact: true }))
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab')
    if (await stop.evaluate((node) => node === document.activeElement)) return stop
  }
  throw new Error(`the keyboard never reached "${name}"`)
}

const NEXT = 'Parada 3: Taller 1: configuración del entorno. Es lo que sigue'

test('every stop is reached with the keyboard, says its state and opens', async ({ page }) => {
  await open(page, [1366, 768])
  expect(await labels(page)).toHaveLength((await drawn(page)).length)
  expect((await labels(page)).filter((label) => label?.endsWith('Completada'))).toHaveLength(2)

  const stop = await tabTo(page, NEXT)
  await expect(stop).toHaveCSS('opacity', '1')
  await page.keyboard.press('Enter')
  const entry = app(page).getByRole('dialog', { name: 'Taller 1: configuración del entorno' })
  await expect(entry).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(entry).toHaveCount(0)
  await expect(stop).toBeFocused()
})

test('the mouse still meets the drawing, and sees no button', async ({ page }) => {
  await open(page, [1366, 768])
  for (const spot of await drawn(page)) expect(spot.under).toBe('CANVAS')
  for (const stop of await stops(page).all()) await expect(stop).toHaveCSS('opacity', '0')
})

// The host's word on an activity: its availability, then its completion.
const hostSays = (page: Page, cmid: string, column: 0 | 1, value: string) =>
  page
    .locator('tr', { has: page.getByRole('cell', { name: cmid, exact: true }) })
    .locator('select')
    .nth(column)
    .selectOption(value)

test('a closed stop says why and does not open', async ({ page }) => {
  await open(page, [1366, 768], /^2/)
  const reason = 'Disponible cuando completes «Taller 1».'
  const stop = await tabTo(page, `Parada 3: Quiz de mitad de curso. Bloqueada. ${reason}`)
  await expect(stop).toHaveAttribute('aria-disabled', 'true')
  await expect(app(page).getByRole('tooltip')).toHaveText(reason)
  await page.keyboard.press('Enter')
  await page.waitForTimeout(400)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
})

test('it tells nothing the map does not show', async ({ page }) => {
  await open(page, [1366, 768], /^2/)
  // The last stop, past the closed one, leaves the map; the first is hidden from students.
  await hostSays(page, '106', 1, 'none')
  await hostSays(page, '104', 0, 'hidden')
  await expect.poll(async () => (await drawn(page)).length).toBeLessThan(4)
  const said = await labels(page)
  expect(said).toHaveLength((await drawn(page)).length)
  expect(said[0]).toMatch(/^Parada 1: Próximamente\. /)
  expect(said.join()).not.toMatch(/Guía del curso|Grabación/)
})

test('on a phone the map goes to the stop the keyboard is on', async ({ page }) => {
  await open(page, [360, 640])
  const away = (await drawn(page)).findIndex((spot: { x: number }) => spot.x < 0 || spot.x > 360)
  expect(away).toBeGreaterThanOrEqual(0)
  await tabTo(page, (await labels(page))[away]!)
  await expect
    .poll(async () => {
      const { x, y } = (await drawn(page))[away]
      return x > 0 && x < 360 && y > 0 && y < 640
    })
    .toBe(true)
  // The camera moved, not the box around the canvas.
  const box = app(page).getByRole('group', { name: /^Mapa de / })
  expect(await box.evaluate((node) => [node.scrollLeft, node.scrollTop])).toEqual([0, 0])
})

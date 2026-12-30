import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize, skipTour } from './support.ts'

// The name of the next stop is never under "Continuar". The map is a canvas, so the name is
// read from Konva.

type Node = {
  text?: () => string
  getClientRect: () => { x: number; y: number; width: number; height: number }
}
type Stage = { find: (selector: string) => Node[] }

const button = (page: Page) => app(page).locator('[data-tour="next"]')

const nameBox = async (page: Page) => {
  const label = (await button(page).getAttribute('aria-label')) ?? ''
  return app(page)
    .locator('body')
    .evaluate((_, label) => {
      const [stage] = (window as unknown as { Konva: { stages: Stage[] } }).Konva.stages
      const name = stage
        .find('Text')
        .find((node) => (node.text?.().length ?? 0) > 3 && label.includes(node.text!()))
      if (!name) return null
      const { y, height } = name.getClientRect()
      return { top: y, bottom: y + height }
    }, label)
}

const openMap = async (page: Page, width: number, height: number) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await setFrameSize(page, width, height)
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const welcome = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await welcome.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect.poll(() => nameBox(page)).not.toBeNull()
  await page.waitForTimeout(1000)
}

test('the name of a stop keeps its size on a small map', async ({ page }, info) => {
  // The area a laptop's window leaves.
  await openMap(page, 1065, 599)
  const name = (await nameBox(page))!
  await page.screenshot({ path: info.outputPath('small.png') })
  expect(name.bottom - name.top).toBeGreaterThanOrEqual(11.5)
})

test('the name of a stop low on the map stays clear of the button', async ({ page }, info) => {
  await openMap(page, 1377, 740)
  const roomy = (await nameBox(page))!

  // A frame that ends right under the name, still showing the map from its top.
  await setFrameSize(page, 1377, Math.round(roomy.bottom + 20))
  await page.waitForTimeout(1000)
  const low = (await nameBox(page))!
  await page.screenshot({ path: info.outputPath('low.png') })
  const top = await button(page).evaluate((node) => node.getBoundingClientRect().top)
  expect(low.bottom).toBeLessThanOrEqual(top)
  expect(low.top).toBeGreaterThan(0)
})

import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize, skipTour } from './support.ts'

// Fullscreen: the map takes the whole window, frames itself again on the way in, on the way out
// and when the window changes, and the next stop ends whole and over "Continuar". The map is a
// canvas, so the stop is read from Konva.

type Box = { x: number; y: number; width: number; height: number }
type Node = {
  text?: () => string
  getClientRect: () => Box
  getParent: () => Node & { getParent: () => Node }
}
type Stage = { find: (selector: string) => Node[]; width: () => number; height: () => number }

const next = (page: Page) => app(page).locator('[data-tour="next"]')

// The next stop with its ring and its name.
const stop = async (page: Page) => {
  const label = (await next(page).getAttribute('aria-label')) ?? ''
  return app(page)
    .locator('body')
    .evaluate((_, label) => {
      const [stage] = (window as unknown as { Konva: { stages: Stage[] } }).Konva.stages
      const name = stage
        .find('Text')
        .find((node) => (node.text?.().length ?? 0) > 3 && label.includes(node.text!()))!
      const { x, y, width, height } = name.getParent().getParent().getClientRect()
      return { x, y, right: x + width, bottom: y + height, w: stage.width(), h: stage.height() }
    }, label)
}

const expectFramed = async (page: Page, where: string) => {
  await page.waitForTimeout(500)
  const box = await stop(page)
  const top = await next(page).evaluate((node) => node.getBoundingClientRect().top)
  const inner = await app(page)
    .locator('body')
    .evaluate(() => ({ w: innerWidth, h: innerHeight }))
  if (where !== 'out') {
    const wanted = page.viewportSize()!
    expect(inner, `${where}: the app takes the window`).toEqual({
      w: wanted.width,
      h: wanted.height,
    })
  }
  expect(box.h, `${where}: the map takes the whole height`).toBeGreaterThanOrEqual(inner.h - 2)
  expect(box.x, `${where}: cut at the left`).toBeGreaterThanOrEqual(0)
  expect(box.y, `${where}: cut at the top`).toBeGreaterThanOrEqual(0)
  expect(box.right, `${where}: cut at the right`).toBeLessThanOrEqual(box.w)
  expect(box.bottom, `${where}: under Continuar`).toBeLessThanOrEqual(top)
}

const openMap = async (page: Page) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const welcome = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await welcome.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
}

const enter = async (page: Page) => {
  await app(page).getByRole('button', { name: 'Vista del mapa' }).click()
  await app(page).getByRole('button', { name: 'Pantalla completa' }).click()
  await expect(page.getByRole('button', { name: 'Exit full screen' })).toBeVisible()
}

for (const [width, height] of [
  [1920, 1080],
  [1536, 560],
  [360, 640],
] as const)
  test(`the map is framed again in and out of fullscreen at ${width}x${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height })
    await openMap(page)
    await enter(page)
    await expectFramed(page, 'in')
    await page.screenshot({ path: `test-results/fullscreen-${width}x${height}.png` })
    // Nothing of the app is under the host's button.
    const under = await app(page)
      .locator('body')
      .evaluate(() =>
        [...document.querySelectorAll('button')]
          .filter((node) => {
            const box = node.getBoundingClientRect()
            return box.width > 0 && box.right > innerWidth - 56 && box.top < 56
          })
          .map((node) => node.getAttribute('aria-label') ?? node.textContent)
      )
    expect(under).toEqual([])
    // Zoomed in, a new size keeps the stop in sight.
    await app(page).getByRole('button', { name: 'Acercar' }).click()
    await page.waitForTimeout(600)
    await page.setViewportSize({ width: width - 40, height: height - 60 })
    await expectFramed(page, 'resized')
    await page.setViewportSize({ width, height })
    await page.getByRole('button', { name: 'Exit full screen' }).click()
    await expect(app(page).getByRole('button', { name: 'Vista del mapa' })).toBeVisible()
    await expectFramed(page, 'out')
  })

test('a frame wider than the picture: the map takes a little of the room, whole from top to bottom', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1800, height: 1500 })
  await openMap(page)
  // The picture of the mock level is 16 / 9.
  for (const [width, height, wide] of [
    [1065, 599, 1065],
    [1120, 599, 1120],
    [1150, 599, 1150],
  ]) {
    await setFrameSize(page, width, height)
    await page.waitForTimeout(500)
    const picture = await app(page)
      .locator('body')
      .evaluate(() => {
        const [stage] = (window as unknown as { Konva: { stages: Stage[] } }).Konva.stages
        return stage.find('Image')[0].getClientRect()
      })
    expect(Math.abs(picture.height - height)).toBeLessThan(6)
    expect(Math.abs(picture.width - wide)).toBeLessThan(6)
    await page.locator('#frame-wrap').screenshot({ path: info.outputPath(`${width}.png`) })
  }
})

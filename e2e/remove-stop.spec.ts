import { expect, test, type Page } from '@playwright/test'

// Removing a stop takes it off the map at once and for good, without a reload. The map is a
// canvas, so the stops are read from Konva: in the editor they are its draggable nodes.

type Node = { draggable: () => boolean; absolutePosition: () => { x: number; y: number } }
type Stage = { find: (match: (node: Node) => boolean) => Node[] }

const drawnStops = (page: Page) =>
  page.evaluate(() => {
    const [stage] = (window as unknown as { Konva: { stages: Stage[] } }).Konva.stages
    return stage.find((node) => node.draggable()).map((node) => node.absolutePosition())
  })

test('a removed stop leaves the map and does not come back', async ({ page }) => {
  await page.goto('/')
  await page.getByText('Fundamentos de programación').first().click()
  await page.locator('[data-level-open]').first().click()
  const canvas = page.locator('canvas').first()
  await canvas.waitFor()
  await expect.poll(async () => (await drawnStops(page)).length).toBeGreaterThan(1)
  // The map settles into its frame before a click on it can be aimed.
  await page.waitForTimeout(1500)

  const before = await drawnStops(page)
  const box = (await canvas.boundingBox())!
  await page.mouse.click(box.x + before[0].x, box.y + before[0].y)
  await page.getByRole('button', { name: 'Quitar del mapa' }).click()
  await page.getByRole('button', { name: 'Confirmar eliminación' }).click()

  // Past the requests of the removal, which used to bring the stop back.
  await page.waitForTimeout(2000)
  expect(await drawnStops(page)).toHaveLength(before.length - 1)
})

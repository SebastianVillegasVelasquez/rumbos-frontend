import { expect, test, type Page } from '@playwright/test'

// The editor writes a stop's badge and texts in one dialog. The map is a canvas: its stops are
// read from Konva (see remove-stop.spec.ts).

type Node = { draggable: () => boolean; absolutePosition: () => { x: number; y: number } }
type Stage = { find: (match: (node: Node) => boolean) => Node[] }

const openStop = async (page: Page) => {
  const canvas = page.locator('canvas').first()
  const [first] = await page.evaluate(() => {
    const [stage] = (window as unknown as { Konva: { stages: Stage[] } }).Konva.stages
    return stage.find((node) => node.draggable()).map((node) => node.absolutePosition())
  })
  const box = (await canvas.boundingBox())!
  await page.mouse.click(box.x + first.x, box.y + first.y)
  await page.getByRole('button', { name: 'Textos e insignia' }).click()
  return page.getByRole('dialog', { name: 'Textos e insignia de la parada' })
}

test('the badge and the texts of a stop are written and kept', async ({ page }, info) => {
  await page.goto('/')
  await page.getByText('Fundamentos de programación').first().click()
  await page.locator('[data-level-open]').first().click()
  await page.locator('canvas').first().waitFor()
  // The map settles into its frame before a click on it can be aimed.
  await page.waitForTimeout(1500)

  const dialog = await openStop(page)
  const badge = dialog.getByLabel('Nombre de la insignia')
  await expect(badge).toHaveValue('')
  await expect(badge).toHaveAttribute('placeholder', 'Quiz de introducción')
  await badge.fill('Primer paso')
  await dialog.getByLabel('Ya sabes…').fill('Saludar en el muelle.')
  await dialog.getByLabel('Misión').fill('Conoce a tu guía.')
  await dialog.getByLabel('Minutos aproximados').fill('5')
  await page.screenshot({ path: info.outputPath('texts.png') })
  await dialog.getByRole('button', { name: 'Guardar' }).click()
  await expect(dialog).toHaveCount(0)

  const again = await openStop(page)
  await expect(again.getByLabel('Nombre de la insignia')).toHaveValue('Primer paso')
  await expect(again.getByLabel('Ya sabes…')).toHaveValue('Saludar en el muelle.')
  await expect(again.getByLabel('Minutos aproximados')).toHaveValue('5')
  await expect(again.getByLabel('Consejo')).toHaveValue('')
})

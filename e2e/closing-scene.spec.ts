import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize, skipTour } from './support.ts'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'

// The closing flow drawn as a road: one stop per step, keepsakes into the suitcase.

const common = { mandatory: true, revision: 1 }
const note = (key: string, title: string) => ({
  ...common,
  type: 'html',
  key,
  title,
  html: `<p>${title}: contenido.</p>`,
  css: null,
  ack: null,
  minSeconds: 0,
})
const hello = {
  ...common,
  type: 'welcome',
  key: 'closhello1',
  title: '¡Llegaste al final!',
  message: 'Recoge tus recuerdos.',
  buttonLabel: null,
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })

const open = async (page: Page, steps: object[]) => {
  const closing = {
    enabled: true,
    title: null,
    message: null,
    video: null,
    playOnEnter: null,
    show: 'always',
    steps,
  }
  await serveClosingStatus(page.context(), { value: closingStatus('required') })
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
  await enterFromCard(page)
  await expect(dialog(page)).toBeVisible()
}

test('a keepsake is unwrapped, saved in the suitcase and counted', async ({ page }, info) => {
  await open(page, [hello, note('closenote1', 'Tu guía'), note('closenote2', 'Audiolibro')])
  const flow = dialog(page)
  await expect(flow.getByRole('heading', { name: '¡Llegaste al final!' })).toBeVisible()
  await expect(flow.getByRole('button', { name: 'Abrir mi maleta (0 de 2)' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('start.png') })
  await flow.getByRole('button', { name: 'Recoger recuerdos' }).click()
  await expect(flow.getByRole('button', { name: /Toca para ver/ })).toBeVisible()
  await page.screenshot({ path: info.outputPath('reveal.png') })
  const save = flow.getByRole('button', { name: 'Guardar en mi maleta' })
  await expect(save).toBeVisible()
  await page.screenshot({ path: info.outputPath('sheet.png') })
  await save.click()
  await expect(save).toBeHidden()
  await flow.getByRole('button', { name: 'Abrir mi maleta (1 de 2)' }).click()
  await expect(flow.getByRole('button', { name: 'Tu guía', exact: true })).toBeVisible()
  // What is missing is a silhouette: it says so and cannot be opened.
  await expect(flow.getByText('Por descubrir')).toBeVisible()
  await expect(flow.getByRole('button', { name: 'Audiolibro' })).toHaveCount(0)
  await flow.screenshot({ path: info.outputPath('bag.png') })
})

for (const [width, height] of [
  [360, 740],
  [1280, 640],
  [2560, 1080],
]) {
  test(`${width}x${height}: eight stops never overlap or leave the window`, async ({
    page,
  }, info) => {
    const steps = [
      hello,
      ...Array.from({ length: 7 }, (_, i) => note(`closenote${i}`, `Nota ${i + 1}`)),
    ]
    await open(page, steps)
    await setFrameSize(page, width, height)
    const stops = dialog(page).locator('.cv-stop')
    await expect(stops).toHaveCount(9)
    const boxes = await stops.evaluateAll((items) =>
      items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect)
    )
    boxes.forEach((box, i) => {
      expect(box.left).toBeGreaterThanOrEqual(0)
      expect(box.right).toBeLessThanOrEqual(width)
      expect(box.bottom).toBeLessThanOrEqual(height)
      expect(box.height).toBeGreaterThanOrEqual(width < 480 ? 24 : 44)
      // A phone puts the next stop on its own row, as a button: no two may overlap.
      for (const other of boxes.slice(i + 1)) {
        const apart =
          box.right <= other.left + 1 ||
          other.right <= box.left + 1 ||
          box.bottom <= other.top + 1 ||
          other.bottom <= box.top + 1
        expect(apart).toBe(true)
      }
    })
    await page.screenshot({ path: info.outputPath('road.png') })
  })
}

test('the step changes when the traveller arrives, and a second tap does not skip', async ({
  page,
}) => {
  await open(page, [hello, note('closenote1', 'Tu guía'), note('closenote2', 'Audiolibro')])
  const flow = dialog(page)
  const walk = flow.getByRole('button', { name: 'Recoger recuerdos' })
  await walk.click()
  await walk.click({ force: true })
  // Still on the way: the step left behind has not changed.
  await expect(flow.getByText('Paso 1 de 3').first()).toBeVisible()
  await expect(walk).toHaveAttribute('aria-disabled', 'true')
  await expect(flow.getByText('Paso 2 de 3').first()).toBeVisible()
  await expect(flow.getByRole('button', { name: 'Guardar en mi maleta' })).toBeVisible()
  await expect(flow.getByText('Paso 2 de 3').first()).toBeVisible()
  // The sheet takes the focus.
  await expect(flow.getByRole('button', { name: 'Cerrar' })).toBeFocused()
})

test('the accessibility buttons never cover the sheet close button', async ({ page }) => {
  await open(page, [hello, note('closenote1', 'Tu guía')])
  await setFrameSize(page, 390, 700)
  await page.evaluate(() => {
    const frame = document.querySelector('iframe')!.contentWindow!
    frame.postMessage({ type: 'rumbos:host-fullscreen', v: 1, on: true }, '*')
    frame.postMessage(
      { type: 'rumbos:host-display-prefs', v: 1, fontScale: 1, contrast: false },
      '*'
    )
  })
  const flow = dialog(page)
  await flow.getByRole('button', { name: 'Recoger recuerdos' }).click()
  await flow.getByRole('button', { name: /Toca para ver/ }).click()
  const close = flow.getByRole('group', { name: 'Tu guía' }).getByRole('button', { name: 'Cerrar' })
  const buttons = app(page).getByRole('group', { name: /accesibilidad/i })
  await expect(buttons).toBeVisible()
  // The sheet grows with its content, so the whole column of the buttons stays clear.
  await expect
    .poll(async () => {
      const [a, b] = [await close.boundingBox(), await buttons.boundingBox()]
      return a!.x + a!.width <= b!.x
    })
    .toBe(true)
})

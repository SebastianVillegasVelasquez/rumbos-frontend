import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { app, skipTour } from './support.ts'
import { closingCard, closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'

// The passport of the closing flow: the stamp falls on its own.
// The author's own stamp for the closing flow: a PNG per outcome, uploaded in the closing editor
// (POST /assets, kind=image) and stamped by the player; an outcome without a picture keeps the
// stamp the app draws.

// A real 1x1 PNG with a transparent pixel (RGBA), so the upload is a PNG for the mock too.
const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
)
const png = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG_1X1 })

// The closing player draws a road and opens the passport over it.
const sheetOf = (page: Page, title = 'Sello del pasaporte') =>
  app(page).getByRole('dialog', { name: title, exact: true })

const closingEmpty = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps: [],
}

const openClosingEditor = async (page: Page, extra = '') => {
  await page.goto('/mock-host/index.html')
  await page.locator('label:has-text("role") select').selectOption('editor')
  await page.locator('label:has-text("editing on") input').check()
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockClosingJson=${encodeURIComponent(JSON.stringify(closingEmpty))}${extra}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  await level.click()
  await app(page)
    .getByRole('button', { name: /^Apariencia/ })
    .first()
    .click()
  await app(page).getByRole('button', { name: 'Cierre', exact: true }).first().click()
  const tab = app(page)
  await tab.getByRole('button', { name: 'Sello de pasaporte', exact: true }).click()
  return tab
}

test.describe('closing stamp image', () => {
  test('an uploaded PNG is previewed in the editor and stamped by the preview', async ({
    page,
  }) => {
    const tab = await openClosingEditor(page)
    // Nothing chosen yet: the app draws the stamp, and the editor says so.
    await expect(tab.getByText('Sin imagen: la app dibuja el sello.')).toHaveCount(2)

    const passed = tab.getByRole('img', { name: 'Vista previa: Sello de quien aprueba' })
    const visited = tab.getByRole('img', { name: 'Vista previa: Sello de quien solo visita' })
    await tab.getByLabel('Subir PNG: Sello de quien aprueba').setInputFiles(png('aprobado.png'))
    await expect(passed).toBeVisible()
    await tab.getByLabel('Subir PNG: Sello de quien solo visita').setInputFiles(png('visita.png'))
    await expect(passed).toBeVisible()
    await expect(visited).toBeVisible()
    await expect(tab.getByText('Sin imagen: la app dibuja el sello.')).toHaveCount(0)

    // A file that is not a PNG is refused before it is sent, in Spanish.
    await tab
      .getByLabel('Subir PNG: Sello de quien aprueba')
      .setInputFiles({ name: 'foto.jpg', mimeType: 'image/jpeg', buffer: PNG_1X1 })
    await expect(tab.getByText('El sello debe ser un archivo PNG.')).toBeVisible()
    await expect(passed).toBeVisible()

    // The preview reads no result, so it stamps a visit: the visit picture.
    await tab.getByRole('button', { name: 'Probar el flujo' }).click()
    const flow = sheetOf(page)
    const stamped = flow.locator('img[data-stamp="custom"]')
    await expect(stamped).toBeVisible()
    await expect(stamped).toHaveAttribute('src', /^blob:/)
    await expect(stamped).toHaveAttribute('alt', 'VISITADO')
    expect(await stamped.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1)
    await expect(flow.locator('.passport-stamp')).toHaveCount(0)
  })

  test('a server with uploads off says so instead of blaming the connection', async ({ page }) => {
    const tab = await openClosingEditor(page, '&mockAssets=down')
    await tab.getByLabel('Subir PNG: Sello de quien aprueba').setInputFiles(png('aprobado.png'))
    await expect(tab.getByRole('alert')).toContainText(/desactivada en tu sitio/)
  })

  test('removing the picture goes back to the stamp the app draws', async ({ page }) => {
    const tab = await openClosingEditor(page)
    await tab.getByLabel('Subir PNG: Sello de quien solo visita').setInputFiles(png('visita.png'))
    await expect(
      tab.getByRole('img', { name: 'Vista previa: Sello de quien solo visita' })
    ).toBeVisible()

    await tab.getByRole('button', { name: 'Quitar imagen' }).click()
    await expect(tab.getByText('Sin imagen: la app dibuja el sello.')).toHaveCount(2)

    await tab.getByRole('button', { name: 'Probar el flujo' }).click()
    const flow = sheetOf(page)
    await expect(flow.locator('.passport-stamp')).toBeVisible()
    await expect(flow.locator('img[data-stamp="custom"]')).toHaveCount(0)
  })
})

// The student's side: the outcome decides which picture, and only that one.
const SEEDED_STAMP = '00000000-0000-4000-8000-0000000000d1'
const stampFlow = (fields: object) => ({
  ...closingEmpty,
  steps: [
    {
      type: 'stamp',
      key: 'closestamp1',
      title: 'Tu pasaporte',
      mandatory: true,
      revision: 1,
      ...fields,
    },
  ],
})

// The map opens as for a student who has not passed (the final exam is still `required`); a
// student who passes while the closing is open brings that result to the stamp, which reads it
// again once the status it holds is stale (15 s).
const openAsStudent = async (page: Page, flow: object, final: 'passed' | 'required') => {
  const status = { value: closingStatus('required') as object }
  await serveClosingStatus(page.context(), status)
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click({ timeout: 20_000 })
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
  if (final === 'passed') {
    status.value = closingStatus('passed')
    await page.waitForTimeout(16_000)
  }
  await enterFromCard(page)
  const sheet = sheetOf(page, 'Tu pasaporte')
  return sheet
}

test.describe('closing stamp image: the student', () => {
  test('who passed gets the passed picture', async ({ page }) => {
    const dialog = await openAsStudent(page, stampFlow({ passedAssetId: SEEDED_STAMP }), 'passed')
    const stamped = dialog.locator('img[data-stamp="custom"]')
    await expect(stamped).toBeVisible()
    await expect(stamped).toHaveAttribute('alt', 'APROBADO')
    await expect(stamped).toHaveAttribute('src', /demo\/stamp-a1\.png$/)
    await expect.poll(() => stamped.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(256)
  })

  test('who only visited does not get the picture of the one who passed', async ({ page }) => {
    const dialog = await openAsStudent(page, stampFlow({ passedAssetId: SEEDED_STAMP }), 'required')
    await expect(dialog.locator('.passport-stamp')).toContainText('VISITADO')
    await expect(dialog.locator('img[data-stamp="custom"]')).toHaveCount(0)
  })

  test('a picture that cannot load falls back to the drawn stamp', async ({ page }) => {
    await page.route(/demo\/stamp-a1\.png/, (route) => route.abort())
    const dialog = await openAsStudent(page, stampFlow({ passedAssetId: SEEDED_STAMP }), 'passed')
    await expect(dialog.locator('.passport-stamp')).toContainText('APROBADO')
    await expect(dialog.locator('img[data-stamp="custom"]')).toHaveCount(0)
  })
})

// The author's real stamp artwork, a round 100x100 PNG with a transparent corner.
const SELLO_ENG = fileURLToPath(new URL('./fixtures/sello-eng.png', import.meta.url))

test.describe('closing passport with the ENG stamp', () => {
  test('the uploaded picture falls on the preview passport', async ({ page }) => {
    const tab = await openClosingEditor(page)
    await tab.getByLabel('Subir PNG: Sello de quien solo visita').setInputFiles(SELLO_ENG)
    await expect(
      tab.getByRole('img', { name: 'Vista previa: Sello de quien solo visita' })
    ).toBeVisible()

    await tab.getByRole('button', { name: 'Probar el flujo' }).click()
    const passport = sheetOf(page)
    const stamped = passport.locator('img[data-stamp="custom"]')
    await expect(stamped).toBeVisible()
    expect(await stamped.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(100)
    await expect(passport.getByText('Nombre Apellido')).toBeVisible()
    await expect(passport.getByText(/^Sello de visita/)).toBeVisible()
  })

  test('who passed sees their name, course, date and the stamp', async ({ page }, testInfo) => {
    await page.route(/demo\/stamp-a1\.png/, (route) =>
      route.fulfill({ path: SELLO_ENG, contentType: 'image/png' })
    )
    const passport = await openAsStudent(
      page,
      stampFlow({ passedAssetId: SEEDED_STAMP, label: 'A1' }),
      'passed'
    )
    await expect(passport.getByText('Laura Gómez')).toBeVisible()
    await expect(passport.getByText('1 dic 2026')).toBeVisible()
    await expect(passport.getByText(/¡Sello obtenido! Completaste .+ · A1\./)).toBeVisible()
    const stamped = passport.locator('img[data-stamp="custom"]')
    await expect.poll(() => stamped.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(100)
    await expect(passport.getByRole('button', { name: 'Sellar otra vez' })).toBeEnabled()
    await page.screenshot({ path: testInfo.outputPath('passport.png') })
  })
})

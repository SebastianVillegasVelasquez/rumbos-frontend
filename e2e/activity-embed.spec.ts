import { expect, test, type Page } from '@playwright/test'
import { app, openMenu, skipTour, walkOn, settle } from './support.ts'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'

// The file of a Moodle resource inside the closing sheet (contract v5.15, plugin
// docs/HOST-CONTRACT.md, "Embedded file of an activity"), against the mock host, which plays the
// plugin: it hands over the bytes of a PDF or a WAV, or refuses. Chromium and WebKit.

const closing = (steps: object[]) => ({
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps,
})

const activityStep = {
  type: 'moodle_activity',
  key: 'activity001',
  title: 'Guía de inicio',
  mandatory: true,
  revision: 1,
  cmid: 41,
}
const textStep = {
  type: 'html',
  key: 'closehtml1',
  title: 'Lo que lograste',
  mandatory: true,
  revision: 1,
  html: '<h2>Lo que lograste</h2><p>Terminaste el nivel.</p>',
  css: null,
  ack: null,
  minSeconds: 0,
}

const choose = (page: Page, label: string, value: string) =>
  page.locator(`label:has-text("${label}") select`).selectOption(value)

const load = async (page: Page, query: string) => {
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1${query}`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  return level
}

const asJson = (value: object) => `&mockClosingJson=${encodeURIComponent(JSON.stringify(value))}`
const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })
const next = (page: Page) => dialog(page).getByRole('button', { name: /^(Continuar|Terminar)$/ })
const openButton = (page: Page) =>
  dialog(page).getByRole('button', { name: /^(Abrir|Abriendo…|Abrir de nuevo|Reintentar): Guía/ })
const done = (page: Page) => dialog(page).getByRole('button', { name: 'Ya lo vi' })
const download = (page: Page) => dialog(page).getByRole('button', { name: /^Descargar/ })

// A student reaching the closing flow whose first step is the activity, on a host that can (or
// cannot) hand the file over.
const studentAtActivity = async (
  page: Page,
  embed: 'on' | 'off',
  scenario: string,
  steps: object[] = [activityStep, textStep]
) => {
  // The app's frame as the plugin writes it (templates/embed.mustache).
  await page.addInitScript(() => {
    const create = document.createElement.bind(document)
    document.createElement = ((tag: string, options?: ElementCreationOptions) => {
      const node = create(tag, options)
      if (tag === 'iframe' && location.pathname.startsWith('/mock-host/'))
        node.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-downloads')
      return node
    }) as typeof document.createElement
  })
  await page.goto('/mock-host/index.html')
  await choose(page, 'embed capability', embed)
  await choose(page, 'embed scenario', scenario)
  await choose(page, 'activity scenario', 'opens, closes after 1 s')
  await serveClosingStatus(page.context(), { value: closingStatus('required') })
  const level = await load(page, `&mockWelcome=disabled${asJson(closing(steps))}`)
  await level.click()
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
  await enterFromCard(page)
  await expect(dialog(page)).toBeVisible()
}

test.describe('closing sheet: the file inside the page', () => {
  test('shows the PDF in the sheet, lets them download it, and counts it only after "Ya lo vi"', async ({
    page,
  }, info) => {
    await studentAtActivity(page, 'on', 'pdf')
    // No overlay: the document is on the sheet itself, drawn by the app. The browser's own viewer
    // does not start inside the host's sandboxed frame.
    const pdf = dialog(page).getByRole('region', { name: 'Documento: Guía de inicio' })
    await expect(pdf.getByText('Página 1 de 1. Cartilla')).toBeAttached({ timeout: 15_000 })
    const ink = await pdf.locator('canvas').evaluate((node) => {
      const canvas = node as HTMLCanvasElement
      const { data } = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
      return data.some((value, i) => i % 4 === 0 && value < 100)
    })
    expect(ink, 'the page has its text drawn').toBe(true)
    await dialog(page).screenshot({ path: info.outputPath('pdf.png') })
    await expect(dialog(page).getByText(/^Míralo aquí o descárgalo/)).toBeVisible()
    // Seen is not decided by looking at it: the step still waits for the student to say so.
    await expect(next(page)).toHaveAttribute('aria-disabled', 'true')

    const [saved] = await Promise.all([page.waitForEvent('download'), download(page).click()])
    expect(saved.suggestedFilename()).toBe('Cartilla.pdf')
    const path = await saved.path()
    const { readFileSync } = await import('node:fs')
    expect(readFileSync(path).subarray(0, 5).toString('latin1')).toBe('%PDF-')

    await done(page).click()
    await expect(dialog(page).getByText('Ya viste esta actividad.')).toBeVisible({ timeout: 8000 })
    await expect(pdf).toHaveCount(0)
    await settle(dialog(page))
    await expect(next(page)).toHaveAttribute('aria-disabled', 'false')
    await walkOn(dialog(page))
    await expect(dialog(page).getByRole('heading', { name: 'Lo que lograste' })).toBeVisible()
  })

  test('the document can be read over the whole app, and closing it goes back to the sheet', async ({
    page,
  }, info) => {
    await studentAtActivity(page, 'on', 'pdf')
    const small = dialog(page).getByRole('region', { name: 'Documento: Guía de inicio' })
    await expect(small.getByText('Página 1 de 1. Cartilla')).toBeAttached({ timeout: 15_000 })
    const before = (await small.boundingBox())!
    const enlarge = dialog(page).getByRole('button', { name: 'Ampliar', exact: true })
    // In sight before the document, without scrolling the sheet.
    await expect(enlarge).toBeInViewport({ ratio: 1 })
    expect((await enlarge.boundingBox())!.y).toBeLessThan(before.y)
    await enlarge.click()

    const large = app(page).getByTestId('pdf-large')
    const pages = large.getByRole('region', { name: 'Documento: Guía de inicio' })
    await expect(pages.getByText('Página 1 de 1. Cartilla')).toBeAttached({ timeout: 15_000 })
    await expect(pages).toBeFocused()
    const frame = (await page.locator('iframe').first().boundingBox())!
    const after = (await pages.boundingBox())!
    expect(after.width).toBeGreaterThan(frame.width * 0.95)
    expect(after.height).toBeGreaterThan(before.height * 1.3)
    // On a wide screen the page keeps a width that can be read.
    expect((await large.locator('[data-pdf-page]').boundingBox())!.width).toBeLessThanOrEqual(1024)
    await page.screenshot({ path: info.outputPath('large.png') })

    // Escape closes the large document only.
    await page.keyboard.press('Escape')
    await expect(large).toHaveCount(0)
    await expect(small).toBeVisible()
    await expect(enlarge).toBeFocused()
    await enlarge.click()
    await large.getByRole('button', { name: 'Reducir' }).click()
    await expect(large).toHaveCount(0)
    await expect(done(page)).toBeVisible()
  })

  test('plays an audio file in the sheet and downloads it under its own name', async ({ page }) => {
    await studentAtActivity(page, 'on', 'audio')
    const audio = dialog(page).locator('audio')
    await expect(audio).toBeAttached()
    expect(await audio.getAttribute('src')).toMatch(/^blob:/)
    const [saved] = await Promise.all([page.waitForEvent('download'), download(page).click()])
    expect(saved.suggestedFilename()).toBe('Audiolibro.wav')
    await done(page).click()
    await expect(dialog(page).getByText('Ya viste esta actividad.')).toBeVisible({ timeout: 8000 })
  })

  test('the overlay stays one press away while the file is shown', async ({ page }) => {
    await studentAtActivity(page, 'on', 'pdf')
    await expect(dialog(page).getByRole('region', { name: /^Documento: / })).toBeVisible()
    await openButton(page).click()
    await expect(dialog(page).getByText('Ya viste esta actividad.')).toBeVisible({ timeout: 8000 })
  })

  for (const scenario of ['too_large', 'unsupported', 'not html'] as const) {
    test(`falls back to the open button when the file cannot be shown (${scenario})`, async ({
      page,
    }) => {
      await studentAtActivity(page, 'on', scenario)
      await expect(openButton(page)).toBeEnabled()
      await expect(dialog(page).locator('object, audio')).toHaveCount(0)
      await expect(done(page)).toHaveCount(0)
      await openButton(page).click()
      await expect(dialog(page).getByText('Ya viste esta actividad.')).toBeVisible({
        timeout: 8000,
      })
    })
  }

  test('a host that predates the capability keeps the open button, and nothing is asked of it', async ({
    page,
  }) => {
    await studentAtActivity(page, 'off', 'pdf')
    await expect(openButton(page)).toBeEnabled()
    await expect(dialog(page).locator('object, audio')).toHaveCount(0)
    await expect(page.locator('body')).not.toContainText('activity-embed')
  })

  test('access refused says so, as for the overlay', async ({ page }) => {
    await studentAtActivity(page, 'on', 'forbidden')
    await expect(
      dialog(page).getByText(/^No tienes acceso a esta actividad en este momento/)
    ).toBeVisible()
  })
})

test.describe('seeing a keepsake again', () => {
  const pdfObject = (page: Page) => app(page).getByRole('region', { name: /^Documento: / })

  test('the map suitcase opens the file of a kept activity', async ({ page }) => {
    await page.context().route(/\/trainer\/closing\/suitcase(\?.*)?$/, (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          items: [{ step_key: activityStep.key, kept_at: '2026-12-18T10:00:00Z' }],
        }),
      })
    )
    await page.goto('/mock-host/index.html')
    await choose(page, 'embed capability', 'on')
    await choose(page, 'embed scenario', 'pdf')
    await serveClosingStatus(page.context(), { value: closingStatus('required') })
    const level = await load(page, `&mockWelcome=disabled${asJson(closing([activityStep]))}`)
    await level.click()
    const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
    await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
    await skipTour(page)
    await openMenu(page)
    await app(page).getByRole('button', { name: 'Mi maleta (1 de 1)' }).click()
    await app(page).getByRole('button', { name: 'Guía de inicio', exact: true }).click()
    await expect(pdfObject(page)).toBeVisible()
    await app(page).getByTestId('keepsake').getByRole('button', { name: 'Cerrar' }).click()
    await expect(pdfObject(page)).toHaveCount(0)
  })

  test('the trial run shows the file once the editor asks for it', async ({ page }) => {
    await page.goto('/mock-host/index.html')
    await page.locator('label:has-text("role") select').selectOption('editor')
    await page.locator('label:has-text("editing on") input').check()
    await choose(page, 'embed capability', 'on')
    await choose(page, 'embed scenario', 'pdf')
    const level = await load(page, asJson(closing([activityStep])))
    await level.click()
    await app(page)
      .getByRole('button', { name: /^Apariencia/ })
      .first()
      .click()
    await app(page).getByRole('button', { name: 'Cierre', exact: true }).first().click()
    await app(page).getByRole('button', { name: 'Probar el flujo' }).click()
    const flow = dialog(page)
    await flow.getByRole('button', { name: /Toca para ver/ }).click({ force: true })
    await expect(pdfObject(page)).toHaveCount(0)
    await flow.getByRole('button', { name: /^Abrir de verdad/ }).click()
    await expect(pdfObject(page)).toBeVisible()
  })
})

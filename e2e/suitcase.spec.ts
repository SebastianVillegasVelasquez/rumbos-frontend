import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { validated } from '../src/contracts/openapiExample.ts'
import { closingStatus, serveClosingStatus } from './closingStatus.ts'
import { app, openMenu, setFrameSize, skipTour } from './support.ts'

// The closing suitcase is kept by the backend: what a student puts in it is still there after
// a reload, the map can open it, and the flow shows it once more before the goal.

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
const closing = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps: [hello, note('closenote1', 'Tu guía'), note('closenote2', 'Audiolibro')],
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })

// The backend's suitcase: it lives outside the page, so it survives the reloads below. Every
// body it sends is checked against contracts/openapi.json.
const serveSuitcase = async (context: BrowserContext, kept: string[]) => {
  const body = () =>
    validated('GET', '/trainer/closing/suitcase', 200, {
      items: kept.map((step_key) => ({ step_key, kept_at: '2026-12-18T10:00:00Z' })),
    })
  await context.route(/\/trainer\/closing\/suitcase(\/[^/?]+)?(\?.*)?$/, (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      const key = decodeURIComponent(new URL(request.url()).pathname.split('/').pop() ?? '')
      if (!kept.includes(key)) kept.push(key)
    }
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body()) })
  })
}

const visit = async (page: Page, flow: object = closing) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(
    `${base}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  const onLevel = app(page).locator('[data-hud-dim]')
  await expect(level.or(onLevel).first()).toBeVisible({ timeout: 15_000 })
  if (!(await onLevel.isVisible())) await level.click()
}

const closeIntro = async (page: Page) => {
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
}

const enter = async (page: Page) => {
  await app(page)
    .getByTestId('closing-card')
    .getByRole('button', { name: 'Continuar al cierre' })
    .click()
  await expect(dialog(page)).toBeVisible()
}

test('what is kept is still there after a reload, and the map opens the suitcase', async ({
  page,
  context,
}, info) => {
  const kept: string[] = []
  await serveSuitcase(context, kept)
  await serveClosingStatus(context, { value: closingStatus('required') })
  await visit(page)
  await closeIntro(page)
  await enter(page)

  const flow = dialog(page)
  await flow.getByRole('button', { name: 'Recoger recuerdos' }).click()
  await flow.getByRole('button', { name: 'Guardar en mi maleta' }).click()
  // The backend has it, once, under the step's key.
  await expect.poll(() => kept).toEqual(['closenote1'])
  await expect(flow.getByText('25 XP')).toBeVisible()

  // The student comes back: the app loads again and the map offers the suitcase.
  await page.getByRole('button', { name: '(Re)load app' }).dispatchEvent('click')
  await visit(page)
  await openMenu(page)
  const bag = app(page).getByRole('button', { name: 'Mi maleta (1 de 2)' })
  await expect(bag).toBeVisible({ timeout: 20_000 })
  await bag.click()
  const list = app(page).getByRole('dialog', { name: 'Mi maleta' })
  await expect(list.getByText('Tu guía')).toBeVisible()
  await expect(list.getByText('Audiolibro')).toHaveCount(0)

  // Touching it opens it again.
  await list.screenshot({ path: info.outputPath('map-bag.png') })
  await list.getByRole('button', { name: 'Tu guía', exact: true }).click()
  const window = app(page).getByTestId('keepsake')
  await expect(window.locator('iframe')).toBeVisible()
  // Escape closes the window alone: the suitcase is still there.
  await page.keyboard.press('Escape')
  await expect(window).toHaveCount(0)
  await expect(list).toBeVisible()

  // The flow, entered again, counts it from the first stop.
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await enter(page)
  await expect(dialog(page).getByRole('button', { name: 'Abrir mi maleta (1 de 2)' })).toBeVisible()
  await expect(dialog(page).getByText('25 XP')).toBeVisible()
})

test('the suitcase counts everything, and opens each thing in a window over it', async ({
  page,
  context,
}, info) => {
  const kept = ['closenote1', 'closeseal1']
  await serveSuitcase(context, kept)
  await serveClosingStatus(context, { value: closingStatus('passed', { finalOperator: 'gt' }) })
  await visit(page, {
    ...closing,
    steps: [
      ...closing.steps,
      { ...common, type: 'assessment', key: 'closefinal', title: 'Examen final', purpose: 'final' },
      { ...common, type: 'moodle_activity', key: 'closecert1', title: 'Tu certificado', cmid: 116 },
      { ...common, type: 'stamp', key: 'closeseal1', title: 'Tu sello', label: 'A1' },
    ],
  })
  const congratulations = app(page).getByTestId('congratulations')
  await congratulations.getByRole('button').click()
  await closeIntro(page)
  await openMenu(page)
  // The exam is there because the backend says it was passed: nobody saved it.
  const bag = app(page).getByRole('button', { name: 'Mi maleta (3 de 5)' })
  await bag.click()
  const map = app(page).getByRole('dialog', { name: 'Mi maleta' })
  await expect(map.getByText('Por descubrir')).toHaveCount(2)
  const window = app(page).getByTestId('keepsake')
  await map.getByRole('button', { name: 'Examen final', exact: true }).click()
  await expect(window.getByText('92 %')).toBeVisible()
  // A mark that has to be exceeded says so.
  await expect(window.getByText('Se aprueba con más de 75 %.')).toBeVisible()
  await page.waitForTimeout(500)
  await page.locator('#frame-wrap').screenshot({ path: info.outputPath('exam.png') })
  await window.getByRole('button', { name: 'Cerrar' }).click()
  await expect(map.getByRole('button', { name: 'Examen final', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')

  // The same from the road, which does not move.
  await enter(page)
  const flow = dialog(page)
  const place = flow.getByText(/^Paso \d de 6/).first()
  const before = await place.innerText()
  await flow.getByRole('button', { name: 'Abrir mi maleta (3 de 5)' }).click()
  await flow.getByRole('button', { name: 'Tu sello', exact: true }).click()
  await expect(window.getByText(/^¡Sello obtenido!/)).toBeVisible()
  await setFrameSize(page, 375, 740)
  await page.waitForTimeout(500)
  await page.locator('#frame-wrap').screenshot({ path: info.outputPath('seal.png') })
  await page.keyboard.press('Escape')
  await expect(window).toHaveCount(0)
  await setFrameSize(page, 1200, 700)
  await flow.getByRole('button', { name: 'Tu guía', exact: true }).click()
  await expect(window.locator('iframe')).toBeVisible()
  await page.waitForTimeout(500)
  await page.locator('#frame-wrap').screenshot({ path: info.outputPath('note.png') })
  await window.getByRole('button', { name: 'Cerrar' }).click()
  await expect(flow.getByRole('heading', { name: 'Mi maleta' })).toBeVisible()
  expect(await place.innerText()).toBe(before)
})

test('a map with an empty suitcase has no button for it', async ({ page, context }) => {
  await serveSuitcase(context, [])
  await serveClosingStatus(context, { value: closingStatus('required') })
  await visit(page)
  await closeIntro(page)
  await expect(app(page).getByTestId('closing-card')).toBeVisible({ timeout: 20_000 })
  await openMenu(page)
  await expect(app(page).getByRole('button', { name: /^Mi maleta/ })).toHaveCount(0)
  // The floating one is the badges of the stops, and offers no keepsakes yet.
  await app(page)
    .getByRole('button', { name: /^Abrir la maleta: \d+ de \d+ logros$/ })
    .click()
  const badges = app(page).getByRole('dialog', { name: 'Tu maleta de viaje' })
  await expect(badges.getByText('Por descubrir').first()).toBeVisible()
  await expect(badges.getByRole('button', { name: 'Ver recuerdos del cierre' })).toHaveCount(0)
})

test('the last look at the suitcase comes before the goal', async ({ page, context }) => {
  const kept: string[] = []
  await serveSuitcase(context, kept)
  await serveClosingStatus(context, { value: closingStatus('required') })
  await visit(page)
  await closeIntro(page)
  await enter(page)

  const flow = dialog(page)
  await flow.getByRole('button', { name: 'Recoger recuerdos' }).click()
  await flow.getByRole('button', { name: 'Guardar en mi maleta' }).click()
  await expect.poll(() => kept).toEqual(['closenote1'])
  // The second keepsake: save it, then ask for the way forward, which is the goal.
  await flow.getByRole('button', { name: 'Continuar', exact: true }).click()
  await expect(flow.getByRole('button', { name: 'Guardar en mi maleta' })).toBeVisible({
    timeout: 15_000,
  })
  await flow.getByRole('button', { name: 'Guardar en mi maleta' }).click()
  await expect.poll(() => kept).toEqual(['closenote1', 'closenote2'])
  await flow.getByRole('button', { name: 'Terminar' }).first().click()

  await expect(flow.getByRole('heading', { name: 'Tu maleta, antes de llegar' })).toBeVisible()
  await expect(flow.getByText('Reuniste 2 recuerdos de 2.')).toBeVisible()
  await expect(flow.getByRole('button', { name: 'Tu guía', exact: true })).toBeVisible()
  await expect(flow.getByRole('button', { name: 'Audiolibro', exact: true })).toBeVisible()
  // Looking again keeps the flow where it was; arriving ends it.
  await flow.getByRole('button', { name: 'Seguir mirando' }).click()
  await expect(flow.getByRole('heading', { name: 'Tu maleta, antes de llegar' })).toHaveCount(0)
  await flow.getByRole('button', { name: 'Terminar' }).first().click()
  await flow.getByRole('button', { name: 'Llegar a la meta' }).click()
  await expect(dialog(page)).toHaveCount(0, { timeout: 20_000 })
})

import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { validated } from '../src/contracts/openapiExample.ts'
import { closingStatus, serveClosingStatus } from './closingStatus.ts'
import { app, openMenu, skipTour } from './support.ts'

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

const visit = async (page: Page) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(
    `${base}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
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

  // The student comes back: the app loads again and the map offers the suitcase.
  await page.getByRole('button', { name: '(Re)load app' }).dispatchEvent('click')
  await visit(page)
  await openMenu(page)
  const bag = app(page).getByRole('button', { name: 'Mi maleta (1)' })
  await expect(bag).toBeVisible({ timeout: 20_000 })
  await bag.click()
  const list = app(page).getByRole('dialog', { name: 'Mi maleta' })
  await expect(list.getByText('Tu guía')).toBeVisible()
  await expect(list.getByText('Audiolibro')).toHaveCount(0)

  // Touching it opens it again.
  await list.screenshot({ path: info.outputPath('map-bag.png') })
  await list.getByRole('button', { name: 'Tu guía', exact: true }).click()
  await expect(list.locator('iframe')).toBeVisible()
  await list.getByRole('button', { name: 'Volver a la maleta' }).click()

  // The flow, entered again, counts it from the first stop.
  await page.keyboard.press('Escape')
  await expect(list).toHaveCount(0)
  await enter(page)
  await expect(dialog(page).getByRole('button', { name: 'Abrir mi maleta (1 de 2)' })).toBeVisible()
})

test('a map with an empty suitcase has no button for it', async ({ page, context }) => {
  await serveSuitcase(context, [])
  await serveClosingStatus(context, { value: closingStatus('required') })
  await visit(page)
  await closeIntro(page)
  await expect(app(page).getByTestId('closing-card')).toBeVisible({ timeout: 20_000 })
  await openMenu(page)
  await expect(app(page).getByRole('button', { name: /^Mi maleta/ })).toHaveCount(0)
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

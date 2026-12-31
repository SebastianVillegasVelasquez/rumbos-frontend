import { expect, test, type BrowserContext, type Page, type TestInfo } from '@playwright/test'
import { validated } from '../src/contracts/openapiExample.ts'
import { app, setFrameSize, skipTour } from './support.ts'

// Into a stop and back: what is read before the activity opens, and the badge that is won only
// when the host says it is complete.

const TEXTS = {
  101: { stop: { mission: 'Conoce a tu guía.', minutes: 5, tip: 'Ten a mano tu pasaporte.' } },
  103: {
    icon: 'flag',
    lessonText: 'Presentar un pasaporte en inglés.',
    stop: {
      mission: 'Un viajero acaba de llegar al muelle. Ayúdalo a presentar su pasaporte.',
      minutes: 15,
      tip: 'Usa audífonos: hay diálogos para escuchar.',
      badge: 'Pasaporte en regla',
    },
  },
}
// A step that does not come should say so soon.
test.use({ actionTimeout: 12_000 })

const NAME = 'Taller 1: configuración del entorno'
const BADGE = 'Pasaporte en regla'

// The backend's list, outside the page: it survives the reloads.
const serveSeen = async (context: BrowserContext, kept: string[]) => {
  await context.route(/\/trainer\/closing\/suitcase(\/[^/?]+)?(\?.*)?$/, (route) => {
    const request = route.request()
    if (request.method() === 'PUT') {
      const key = decodeURIComponent(new URL(request.url()).pathname.split('/').pop() ?? '')
      if (!kept.includes(key)) kept.push(key)
    }
    const body = validated('GET', '/trainer/closing/suitcase', 200, {
      items: kept.map((step_key) => ({ step_key, kept_at: '2026-12-30T10:00:00Z' })),
    })
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) })
  })
}

type Outcome = 'completes' | 'completes late' | 'left unfinished' | 'no answer'
const activityWill = (page: Page, outcome: Outcome) =>
  page.locator('label:has-text("activity opened from the map") select').selectOption(outcome)

// `again`: the app comes back to the level it was on.
const load = async (page: Page, texts: object = TEXTS, again = false) => {
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(
    `${base}?mockStableIds=1&mockWelcome=disabled&mockStopsJson=${encodeURIComponent(JSON.stringify(texts))}`
  )
  // The host reads the address when the field is left.
  await input.blur()
  await page.getByRole('button', { name: '(Re)load app' }).dispatchEvent('click')
  if (!again) await app(page).getByRole('button', { name: /^1/ }).first().click({ timeout: 20_000 })
  await expect(app(page).locator('button[data-tour="menu"]')).toBeAttached({ timeout: 20_000 })
  if (again) return
  // The welcome opens once per student.
  await app(page)
    .getByRole('dialog', { name: 'Bienvenida al curso' })
    .getByRole('button', { name: 'Cerrar' })
    .first()
    .click({ timeout: 4_000 })
    .catch(() => undefined)
  await skipTour(page)
}
// Room for the largest frame below the controls of the mock host.
test.beforeEach(({ page }) => page.setViewportSize({ width: 1800, height: 2000 }))

const visit = async (page: Page, size: [number, number] = [1366, 768], texts?: object) => {
  await page.goto('/mock-host/index.html')
  await setFrameSize(page, ...size)
  await load(page, texts)
}
const next = (page: Page) => app(page).getByRole('button', { name: /^Continuar: / })
const shot = async (page: Page, info: TestInfo, name: string) => {
  await page.waitForTimeout(900)
  await page.locator('#frame-wrap').screenshot({ path: info.outputPath(`${name}.png`) })
}

// Where the map draws a stop now. It is a canvas: the app's own layout says it.
const stopOnScreen = (page: Page, index: number) =>
  app(page)
    .locator('body')
    .evaluate(async (_, i) => {
      const url = '/src/domains/course-map/index.ts'
      const { getBubbleLayout } = await import(/* @vite-ignore */ url)
      const { container, spots } = getBubbleLayout()
      const box = container.getBoundingClientRect()
      return { x: box.left + spots[i].x, y: box.top + spots[i].y, r: spots[i].r as number }
    }, index)

const SIZES: ReadonlyArray<readonly [string, number, number]> = [
  ['desktop', 1720, 960],
  ['low', 1536, 560],
  ['phone', 360, 640],
]
for (const [label, width, height] of SIZES) {
  test(`into a stop and back with its badge (${label})`, async ({ page, context }, info) => {
    const kept: string[] = []
    await serveSeen(context, kept)
    await visit(page)
    // Loading the app gives the frame its default size back.
    await setFrameSize(page, width, height)
    await activityWill(page, 'completes')

    await next(page).click()
    const entry = app(page).getByRole('dialog', { name: NAME })
    await expect(entry.getByText('Un viajero acaba de llegar')).toBeVisible()
    await expect(entry.getByText('Unos 15 minutos')).toBeVisible()
    const start = entry.getByRole('button', { name: 'Empezar' })
    await expect(start).toBeFocused()
    await expect(start).toBeInViewport({ ratio: 1 })
    await expect(entry.getByRole('button', { name: 'Volver al mapa' })).toBeInViewport({ ratio: 1 })
    await shot(page, info, 'entry')
    await entry.getByText('¿Cómo se juega?').click()
    await expect(entry.getByRole('button', { name: /^Llega al final/ })).toBeVisible()
    await expect(start).toBeInViewport({ ratio: 1 })
    await shot(page, info, 'how')
    // Nothing was opened by looking.
    await expect(page.locator('#log')).not.toContainText('Would open')
    await start.click()
    await expect(page.locator('#log')).toContainText('mod/assign/view.php?id=103')

    const win = app(page).getByRole('dialog', { name: '¡Felicitaciones! Ganaste una insignia' })
    await expect(win.getByRole('heading', { name: BADGE })).toBeVisible({ timeout: 15_000 })
    await expect(win.getByText('Presentar un pasaporte en inglés.')).toBeVisible()
    await expect.poll(() => kept).toEqual(['stop:103'])
    await expect(win.getByText(/^(Te faltan? |¡Ya tienes todas)/)).toBeVisible()
    const keep = win.getByRole('button', { name: 'Guardar en mi maleta' })
    await expect(keep).toBeInViewport({ ratio: 1 })
    // The badge flew out of the stop and is on the card.
    await expect(win.locator('.stop-medal svg')).toBeVisible({ timeout: 5_000 })
    await shot(page, info, 'win')
    await keep.click()
    await expect(app(page).locator('.stop-flying')).toHaveCount(0, { timeout: 5_000 })
    await expect(app(page).getByRole('dialog')).toHaveCount(0)
    await shot(page, info, 'after')

    await app(page)
      .getByRole('button', { name: /^Abrir la maleta: 3 de/ })
      .click()
    const suitcase = app(page).getByRole('dialog', { name: 'Tu maleta de viaje' })
    await page.waitForTimeout(1500)
    await shot(page, info, 'suitcase')
    await suitcase.getByRole('button', { name: BADGE }).click()
    await expect(suitcase.getByText(NAME)).toBeVisible()
    await expect(suitcase.getByText('Presentar un pasaporte en inglés.')).toBeVisible()
    await expect(suitcase.getByRole('button', { name: 'Ver todas' })).toBeFocused()
    await shot(page, info, 'badge')
    await suitcase.getByRole('button', { name: 'Ver todas' }).click()
    await expect(suitcase.getByRole('button', { name: BADGE })).toBeFocused()
  })
}

test('left before the end, the badge waits; it is won if the word comes late', async ({
  page,
  context,
}, info) => {
  await serveSeen(context, [])
  await visit(page)
  await activityWill(page, 'left unfinished')
  const far = (await stopOnScreen(page, 0)).r
  await next(page).click()
  await app(page).getByRole('button', { name: 'Empezar' }).waitFor()
  // The map comes near at once, however long it had been still.
  await expect
    .poll(async () => (await stopOnScreen(page, 0)).r, { timeout: 3_000 })
    .toBeGreaterThan(far * 1.3)
  await app(page).getByRole('button', { name: 'Empezar' }).click()
  await expect(app(page).getByText('Guardando tu avance…')).toBeVisible({ timeout: 5_000 })
  const half = app(page).getByRole('dialog', { name: 'Tu insignia te espera' })
  await expect(half).toBeVisible({ timeout: 10_000 })
  await shot(page, info, 'half')
  await half.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(app(page).getByRole('dialog')).toHaveCount(0)

  // Moodle says it was started.
  await next(page).click()
  const entry = app(page).getByRole('dialog', { name: NAME })
  await expect(entry.getByText('Ya la empezaste. Sigue donde ibas.')).toBeVisible()
  await activityWill(page, 'completes late')
  await entry.getByRole('button', { name: 'Continuar' }).click()
  await expect(
    app(page).getByRole('dialog', { name: '¡Felicitaciones! Ganaste una insignia' })
  ).toBeVisible({ timeout: 15_000 })
})

test('without an answer there is no prize, and it comes on the next visit, once', async ({
  page,
  context,
}) => {
  const kept: string[] = []
  await serveSeen(context, kept)
  await visit(page)
  await activityWill(page, 'left unfinished')
  await next(page).click()
  await app(page).getByRole('button', { name: 'Empezar' }).click()
  await app(page)
    .getByRole('dialog', { name: 'Tu insignia te espera' })
    .getByRole('button', { name: 'Volver al mapa' })
    .click({ timeout: 15_000 })
  expect(kept).toEqual([])

  // Moodle catches up while the student is away: the open app is not told.
  await page.locator('label:has-text("push state on every change") input').uncheck()
  await page
    .locator('tr', { hasText: '103' })
    .locator('select')
    .filter({ hasText: 'incomplete' })
    .selectOption('complete')
  await load(page, TEXTS, true)
  const win = app(page).getByRole('dialog', { name: '¡Felicitaciones! Ganaste una insignia' })
  await expect(win).toBeVisible({ timeout: 15_000 })
  await win.getByRole('button', { name: 'Guardar en mi maleta' }).click({ timeout: 10_000 })
  await expect.poll(() => kept).toEqual(['stop:103'])
  await expect(win).toHaveCount(0)
  await load(page, TEXTS, true)
  await page.waitForTimeout(2500)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
})

test('the first stop opens the notebook, and a completed one is only reviewed', async ({
  page,
  context,
}, info) => {
  await serveSeen(context, [])
  await page.goto('/mock-host/index.html')
  const first = page
    .locator('tr', { hasText: '101' })
    .locator('select')
    .filter({ hasText: 'incomplete' })
  await first.selectOption('incomplete')
  await setFrameSize(page, 1366, 768)
  await load(page)
  await next(page).click()
  const card = app(page).getByRole('dialog', { name: 'Quiz de introducción' })
  await expect(card.getByText('Ten a mano tu pasaporte.')).toBeVisible()
  // How to go through an activity is there without asking for it.
  await expect(card.getByRole('heading', { name: 'Así se juega' })).toBeVisible()
  await expect(card.getByRole('button', { name: 'Volver al mapa' })).toBeInViewport({ ratio: 1 })
  await expect(card.getByRole('button', { name: 'Empezar' })).toBeInViewport({ ratio: 1 })
  await shot(page, info, 'first')
  await setFrameSize(page, 360, 640)
  await expect(card.getByRole('button', { name: 'Empezar' })).toBeInViewport({ ratio: 1 })
  await shot(page, info, 'first-phone')

  // Back with its badge, the notebook says what is left and where the road goes.
  await activityWill(page, 'completes')
  await card.getByRole('button', { name: 'Empezar' }).click()
  const win = app(page).getByRole('dialog', { name: '¡Felicitaciones! Ganaste una insignia' })
  await expect(win.getByText('Te falta una insignia')).toBeVisible({ timeout: 15_000 })
  await expect(win.getByText(`Sigue: ${NAME}`)).toBeVisible()
  await setFrameSize(page, 1366, 768)
  await shot(page, info, 'win-next')
  await win.getByRole('button', { name: 'Guardar en mi maleta' }).click()
  await expect(app(page).getByRole('dialog')).toHaveCount(0)

  // Already won: it opens to be reviewed, and nothing is given again.
  await first.selectOption('complete')
  await setFrameSize(page, 1366, 768)
  await activityWill(page, 'completes')
  await page.waitForTimeout(1500)
  const spot = await stopOnScreen(page, 0)
  await app(page)
    .locator('body')
    .click({ position: { x: spot.x, y: spot.y } })
  await expect(card.getByText(/^Ya tienes esta insignia/)).toBeVisible()
  await card.getByRole('button', { name: 'Repasar' }).click()
  const again = app(page).getByRole('dialog', { name: '¡Buen repaso!' })
  await expect(again).toBeVisible({ timeout: 10_000 })
  await shot(page, info, 'again')
  await again.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
})

test('reduced motion: the same way in and back, without the flights', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await serveSeen(context, [])
  await visit(page)
  await activityWill(page, 'completes')
  await next(page).click()
  await app(page).getByRole('button', { name: 'Empezar' }).click()
  const win = app(page).getByRole('dialog', { name: '¡Felicitaciones! Ganaste una insignia' })
  await win.getByRole('button', { name: 'Guardar en mi maleta' }).click({ timeout: 15_000 })
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
})

test('a server that cannot say which badges were seen raises no alarm', async ({
  page,
  context,
}) => {
  await context.route(/\/trainer\/closing\/suitcase/, (route) => route.fulfill({ status: 502 }))
  await visit(page)
  const failed = page.waitForResponse(/\/trainer\/closing\/suitcase/)
  await next(page).click()
  await failed
  // Past the retry of the query.
  await page.waitForTimeout(3_000)
  await expect(app(page).getByText('El servidor tuvo un problema')).toHaveCount(0)
  await expect(app(page).getByRole('button', { name: 'Empezar' })).toBeVisible()
})

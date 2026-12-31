import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'
import { app, board, openMenu, setFrameSize, skipTour } from './support.ts'
import { TrainerMock } from './trainerMock.ts'

// The main screens against the WCAG 2.2 A and AA rules that a machine can check, at a computer's
// and a phone's size. Passing does not mean the app conforms: most of WCAG needs a person.

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

// Known and waiting for a decision, as fixing it changes what is seen. Take it out once fixed:
// the text of a stop already seen in Misiones is 3.7:1 and should be 4.5:1.
const KNOWN = [
  { rule: 'color-contrast', html: /Ya la viste/ },
  // Not faults: the name has every word that is seen, but not letter by letter.
  // "2/9" is called "2 de 9 logros".
  { rule: 'label-content-name-mismatch', html: /id="map-suitcase"/ },
  // "Quiz Completada" is called "Quiz: Completada. Ver en el mapa".
  { rule: 'label-content-name-mismatch', html: /Ver en el mapa/ },
  // The step's number sits by the word "Continuar" of the next step.
  { rule: 'label-content-name-mismatch', html: /class="route-node/ },
]

const SIZES = [
  [1366, 768],
  [320, 640],
] as const

const check = async (page: Page, screen: string) => {
  // Entrances are over: a text half faded in has no contrast yet.
  await app(page)
    .locator('body')
    .evaluate(() =>
      Promise.race([
        Promise.all(
          document
            .getAnimations()
            .filter((one) => one.effect?.getComputedTiming().endTime !== Infinity)
            .map((one) => one.finished.catch(() => undefined))
        ),
        new Promise((done) => setTimeout(done, 3_000)),
      ])
    )
  const { violations } = await new AxeBuilder({ page })
    .include('#frame-wrap iframe')
    .withTags(TAGS)
    .analyze()
  const found = violations.flatMap(({ id, nodes }) =>
    nodes
      .filter(({ html }) => !KNOWN.some((known) => known.rule === id && known.html.test(html)))
      .map(({ html, failureSummary }) => `${id}: ${html.slice(0, 160)}\n${failureSummary}`)
  )
  expect.soft(found, screen).toEqual([])
}

const load = async (page: Page, query: string) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(`${current.split('?')[0]}?mockStableIds=1${query}`)
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await expect(level(page)).toBeVisible({ timeout: 30_000 })
}
const level = (page: Page) => app(page).getByRole('button', { name: /^1/ }).first()
const leaveFullScreen = (page: Page) =>
  page
    .getByRole('button', { name: 'Exit full screen' })
    .click({ timeout: 5_000 })
    .catch(() => undefined)
const flowOf = (steps: object[]) =>
  encodeURIComponent(
    JSON.stringify({
      enabled: true,
      title: null,
      message: null,
      video: null,
      playOnEnter: true,
      show: 'always',
      steps,
    })
  )

test.skip(
  ({ browserName }) => browserName !== 'chromium',
  'the rules read the page, not the engine'
)
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }))

for (const [width, height] of SIZES) {
  test(`levels, map, Misiones and a stop at ${width}`, async ({ page }) => {
    test.slow()
    await load(page, '&mockWelcome=disabled')
    await setFrameSize(page, width, height)
    await check(page, 'levels')

    await level(page).click()
    const intro = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
    await expect(intro).toBeVisible({ timeout: 15_000 })
    await check(page, 'video of the map')
    await intro.getByRole('button', { name: 'Cerrar' }).first().click()
    await skipTour(page)
    await check(page, 'map')

    await openMenu(page)
    await check(page, 'menu')
    await app(page)
      .getByRole('button', { name: /^Misiones/ })
      .first()
      .click()
    await expect(app(page).getByRole('button', { name: 'Cerrar Misiones' })).toBeVisible()
    await check(page, 'Misiones')
    await app(page).getByRole('button', { name: 'Cerrar Misiones' }).click()

    await app(page)
      .getByRole('button', { name: /^Continuar: / })
      .click()
    await expect(app(page).getByRole('dialog')).toBeVisible()
    await check(page, 'stop')
  })

  test(`welcome at ${width}`, async ({ page }) => {
    const step = { mandatory: false, revision: 1 }
    await load(
      page,
      `&mockWelcomeJson=${flowOf([
        {
          ...step,
          type: 'welcome',
          key: 'welcome001',
          title: 'Hola',
          message: 'Bienvenido.',
          buttonLabel: null,
        },
        {
          ...step,
          type: 'html',
          key: 'html00001',
          title: 'Reglas',
          html: '<h2>Reglas</h2><p>Sé amable.</p>',
          css: null,
          ack: { label: 'Leí y acepto' },
          minSeconds: 0,
        },
        {
          ...step,
          type: 'quiz',
          key: 'quiz00001',
          title: 'Entrada',
          cmid: 101,
          intro: 'Responde.',
          outcomeAbove: 'Muy bien.',
          outcomeBelow: null,
        },
      ])}`
    )
    await level(page).click()
    const flow = app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })
    await expect(flow).toBeVisible()
    await leaveFullScreen(page)
    await setFrameSize(page, width, height)
    const next = flow.getByRole('button', { name: /^(Continuar|Empezar viaje)$/ })
    await check(page, 'welcome')
    await next.click()
    await expect(flow.getByRole('heading', { name: 'Reglas' })).toBeVisible()
    await check(page, "author's page")
    await next.click()
    await expect(flow.getByRole('heading', { name: 'Entrada' })).toBeVisible()
    await check(page, 'quiz')
  })

  test(`exam at ${width}`, async ({ page, context }) => {
    test.slow()
    await new TrainerMock({}).install(context)
    await serveClosingStatus(context, { value: closingStatus('required') })
    const final = {
      type: 'assessment',
      key: 'closefinal1',
      title: 'Evaluación final',
      mandatory: true,
      revision: 1,
      purpose: 'final',
    }
    await load(page, `&mockWelcome=disabled&mockClosingJson=${flowOf([final])}`)
    await level(page).click()
    await app(page)
      .getByRole('dialog', { name: 'Bienvenida al curso' })
      .getByRole('button', { name: 'Cerrar' })
      .first()
      .click()
    await skipTour(page)
    await enterFromCard(page)
    await leaveFullScreen(page)
    await setFrameSize(page, width, height)
    const flow = app(page).getByRole('dialog', { name: 'Cierre', exact: true })
    await board(flow)
    await flow.getByRole('button', { name: 'Empezar la evaluación', exact: true }).first().click()
    await flow.getByRole('button', { name: 'Empezar', exact: true }).first().click()
    for (let section = 1; section <= 5; section++) {
      await flow.getByRole('button', { name: new RegExp(`^Sección ${section}:`) }).click()
      await expect(flow.locator('h2', { hasText: `Sección ${section} de 5` })).toBeVisible()
      await expect(flow.locator('.rounded-lg.border-soft').first()).toBeVisible()
      await check(page, `exam, section ${section}`)
    }
  })
}

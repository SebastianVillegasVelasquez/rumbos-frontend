import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, skipTour, setStageSize } from './support.ts'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'
import { TrainerMock } from './trainerMock.ts'

// The exam screen shows the content and nothing else: its sections in the header, the question
// before leaving it, and the result of a final, at the windows a course gives it.

const closing = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps: [
    {
      type: 'assessment',
      key: 'closefinal1',
      title: 'Evaluación final',
      mandatory: true,
      revision: 1,
      purpose: 'final',
    },
  ],
}

const result = (percent: string, passed: boolean, sections: [string, number, string][]) => ({
  status: 'submitted',
  percent,
  passed,
  pass_percent: 80,
  pass_operator: 'gte',
  band: passed ? 'achieved' : 'consolidating',
  by_section: sections.map(([key, weight, value]) => ({
    key,
    weight,
    percent: value,
    points: '1.00',
    max: 10,
  })),
  by_module: ['M1', 'M2', 'M3'].map((module) => ({ module, percent })),
  attempts: { used: 1, max: 3 },
  gain: null,
  sync: { state: passed ? 'synced' : 'not_required' },
})
const PASSED = result('84.17', true, [
  ['listening', 25, '66.67'],
  ['reading', 25, '100.00'],
  ['use_of_english', 20, '100.00'],
  ['writing', 15, '50.00'],
  ['speaking', 15, '100.00'],
])
const FAILED = result('61.67', false, [
  ['listening', 25, '50.00'],
  ['reading', 25, '66.67'],
  ['use_of_english', 20, '80.00'],
  ['writing', 15, '50.00'],
  ['speaking', 15, '60.00'],
])

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })
const click = (page: Page, name: string) =>
  dialog(page).getByRole('button', { name, exact: true }).first().click()

const start = async (
  page: Page,
  context: BrowserContext,
  size: readonly [number, number],
  outcome: object = PASSED
) => {
  await new TrainerMock({}).install(context)
  await context.route(/\/submit$/, (route) =>
    route.request().method() === 'OPTIONS' ? route.fallback() : route.fulfill({ json: outcome })
  )
  await serveClosingStatus(context, { value: closingStatus('required') })
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await enterFromCard(page)
  await setStageSize(page, size[0], size[1])
  await click(page, 'Empezar la evaluación')
  await click(page, 'Empezar')
  await expect(dialog(page).getByRole('timer')).toBeVisible()
}

const shot = (page: Page, name: string) =>
  page.locator('#frame-wrap').screenshot({ path: `test-results/exam-${name}.png` })

test('the sections are reached from the header, and leaving is asked first', async ({
  page,
  context,
}) => {
  await start(page, context, [1366, 900])
  const sections = dialog(page).getByRole('list', { name: 'Secciones de la evaluación' })
  await expect(sections).toBeVisible()
  await dialog(page).getByRole('radio').first().check({ force: true })
  await page.waitForTimeout(900)
  await shot(page, 'answered-1366x900')
  await sections.getByRole('button', { name: /^Sección 2:/ }).click()
  await expect(sections.getByRole('button', { name: /^Sección 2:.*actual/ })).toBeVisible()
  await sections.getByRole('button', { name: /^Sección 1:/ }).click()

  await click(page, 'Volver al mapa')
  const question = dialog(page).getByRole('alertdialog', { name: '¿Salir de la evaluación?' })
  await expect(question).toContainText('el tiempo sigue corriendo')
  await expect(question.getByRole('button', { name: 'Seguir aquí' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(question).toHaveCount(0)
  await expect(dialog(page).getByRole('timer')).toBeVisible()
  await click(page, 'Volver al mapa')
  await question.getByRole('button', { name: 'Salir' }).click()
  await expect(dialog(page).getByRole('timer')).toHaveCount(0)
})

for (const [width, height] of [
  [1536, 560],
  [1200, 680],
  [360, 640],
  [1366, 900],
] as const)
  for (const [name, outcome] of [
    ['passed', PASSED],
    ['failed', FAILED],
  ] as const)
    test(`the result of a final, ${name}, at ${width}x${height}`, async ({ page, context }) => {
      await start(page, context, [width, height], outcome)
      await expect(
        dialog(page).getByRole('list', { name: 'Secciones de la evaluación' })
      ).toBeVisible()
      if (width === 360) {
        // The two quiet buttons share a row: the room is for the question.
        const top = async (label: string) =>
          (await dialog(page).getByRole('button', { name: label, exact: true }).boundingBox())!.y
        expect(
          Math.abs((await top('Volver al mapa')) - (await top('Revisar y entregar')))
        ).toBeLessThan(4)
      }
      if (name === 'passed') await shot(page, `section-${width}x${height}`)
      await dialog(page)
        .getByRole('button', { name: /^Sección 5:/ })
        .click()
      await click(page, 'Revisar y entregar')
      await click(page, 'Entregar')
      await click(page, 'Sí, entregar')
      await expect(dialog(page).locator('#exam-result-title')).toBeVisible()
      const passed = name === 'passed'
      await expect(
        dialog(page)
          .getByText(passed ? '84.17 %' : '61.67 %')
          .first()
      ).toBeVisible()
      await expect(dialog(page).getByText('Se aprueba con 80 %')).toBeVisible()
      await expect(
        dialog(page).getByText(passed ? 'Para repasar: Listening.' : 'Empieza por: Listening y')
      ).toBeVisible()
      // Stars only for a pass, and never in the way.
      if (passed) await expect(app(page).locator('.game-fx').first()).toBeAttached()
      else await expect(app(page).locator('.game-fx')).toHaveCount(0)
      await page.waitForTimeout(400)
      await shot(page, `${name}-${width}x${height}`)
      const wide = await dialog(page)
        .locator('.flow-card-scroll')
        .evaluate((element) => element.scrollWidth - element.clientWidth)
      expect(wide).toBeLessThanOrEqual(0)
    })

test('with reduced motion there are no stars and nothing grows', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await start(page, context, [1200, 680])
  await click(page, 'Revisar y entregar')
  await click(page, 'Entregar')
  await click(page, 'Sí, entregar')
  const bar = dialog(page).locator('.exam-total .exam-bar > span')
  await expect(bar).toHaveCSS('animation-name', 'none')
  await page.waitForTimeout(900)
  await expect(app(page).locator('.game-fx')).toHaveCount(0)
})

for (const [width, height] of [
  [1920, 1080],
  [1536, 560],
  [1130, 640],
  [360, 640],
] as const)
  test(`the host's exit button leaves the clock in sight at ${width}x${height}`, async ({
    page,
    context,
  }) => {
    await start(page, context, [width, height])
    await dialog(page).getByRole('radio').first().check({ force: true })
    await expect(dialog(page).getByText('Guardado')).toBeVisible()
    // The host's button: 44 px, 8 px from the corner of the window.
    for (const part of [dialog(page).getByRole('timer'), dialog(page).getByText('Guardado')]) {
      const box = await part.evaluate((node) => {
        const { right, top } = node.getBoundingClientRect()
        return { fromRight: innerWidth - right, top }
      })
      expect(box.fromRight >= 52 || box.top >= 52).toBe(true)
    }
  })

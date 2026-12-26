import { expect, test, type Page } from '@playwright/test'
import { app, setFrameSize } from './support.ts'

// The shared first module in the welcome: a student who never did it cannot go on without it,
// and one who did it in any other course never sees it.

const base = { mandatory: true, revision: 1 }
const STEPS = [
  {
    ...base,
    type: 'welcome',
    key: 'welcome001',
    title: 'Bienvenida',
    message: 'Hola.',
    buttonLabel: null,
  },
  {
    ...base,
    type: 'shared_module',
    key: 'module0001',
    title: 'Pilares transversales',
    cmid: 117,
  },
  {
    ...base,
    type: 'html',
    key: 'html000001',
    title: 'Antes de empezar',
    html: '<p>Listo.</p>',
    css: '',
    ack: null,
    minSeconds: 0,
  },
]

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })
const forward = (page: Page) =>
  dialog(page).getByRole('button', { name: /^(Continuar|Terminar|Empezar viaje)$/ })
const moodle = (page: Page, completion: string) =>
  page
    .locator('tr', { has: page.getByRole('cell', { name: '117', exact: true }) })
    .locator('select')
    .last()
    .selectOption(completion)
const elsewhere = (page: Page) =>
  page.locator('label:has-text("module 0 (117) in another course") select').selectOption('done')

const load = async (page: Page, steps: object[] = STEPS) => {
  const flow = { enabled: true, show: 'first_visit', playOnEnter: true, steps }
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/mock-host/index.html')
})

test('holds the student until Moodle says the module is complete', async ({ page }) => {
  await load(page)
  await forward(page).click()
  await expect(dialog(page).getByText('Se hace una sola vez')).toBeVisible()
  await expect(forward(page)).toBeDisabled()

  await dialog(page).getByRole('button', { name: 'Empezar el Módulo 0' }).click()
  await expect(page.locator('#log')).toContainText('rumbos:open-activity')
  // Opened and closed without finishing: still held, and told why.
  await page.getByRole('button', { name: 'Overlay open' }).dispatchEvent('click')
  await page
    .getByRole('button', { name: 'Overlay close + state', exact: true })
    .dispatchEvent('click')
  await expect(dialog(page).getByText(/Todavía no está completo/)).toBeVisible()
  await expect(forward(page)).toBeDisabled()

  await moodle(page, 'complete')
  await expect(dialog(page).getByText('Módulo 0 completado.')).toBeVisible()
  await expect(page.locator('#log')).toContainText(/flow-step-done.*module0001/)
  await forward(page).click()
  await expect(
    dialog(page).getByRole('heading', { name: 'Antes de empezar' }).first()
  ).toBeVisible()
})

test('is not in the path of a student who did it in another course', async ({ page }) => {
  await elsewhere(page)
  await load(page)
  await expect(page.locator('#log')).toContainText(/flow-step-done.*module0001/)
  await forward(page).click()
  await expect(
    dialog(page).getByRole('heading', { name: 'Antes de empezar' }).first()
  ).toBeVisible()
  await expect(dialog(page).getByText('Se hace una sola vez')).toHaveCount(0)
})

test('opens nothing when the module was all there was to do', async ({ page }) => {
  await elsewhere(page)
  await load(page, [STEPS[1]])
  await expect(page.locator('#log')).toContainText(/flow-step-done.*module0001/)
  await expect(dialog(page)).toHaveCount(0)
})

for (const [width, height] of [
  [1280, 720],
  [1100, 500],
  [768, 1024],
  [360, 640],
] as const)
  test(`fits ${width}x${height}, before and after`, async ({ page }) => {
    await load(page, [STEPS[1], STEPS[2]])
    await setFrameSize(page, width, height)
    for (const state of ['pending', 'done']) {
      if (state === 'done') await moodle(page, 'complete')
      const gate = dialog(page).locator('.pillar-gate')
      await expect(gate).toBeVisible()
      await gate.evaluate((element) =>
        Promise.all(element.getAnimations({ subtree: true }).map((item) => item.finished))
      )
      if (state === 'pending')
        await expect(
          dialog(page).getByRole('button', { name: 'Empezar el Módulo 0' })
        ).toBeInViewport({ ratio: 0.95 })
      const cut = await app(page)
        .locator('.flow-card-scroll')
        .evaluate((s) => s.scrollWidth - s.clientWidth)
      expect(cut).toBeLessThanOrEqual(0)
      for (const name of await gate.locator('.pillar-name').all())
        expect(
          await name.evaluate((label) => {
            const inner = label.getBoundingClientRect()
            const shaft = label.parentElement!.getBoundingClientRect()
            return inner.left >= shaft.left - 1 && inner.right <= shaft.right + 1
          })
        ).toBe(true)
      if (process.env.SHOTS)
        await page
          .locator('#frame-wrap iframe')
          .screenshot({ path: `${process.env.SHOTS}/${width}x${height}-${state}.png` })
    }
  })

test('the editor picks the SCORM and is told what would stop the step from working', async ({
  page,
}) => {
  await page.locator('label:has-text("role") select').selectOption('editor')
  await page.locator('label:has-text("editing on") input').check()
  await load(page, [STEPS[0], STEPS[2]])
  const studio = app(page)
  await studio
    .getByRole('button', { name: /^Apariencia/ })
    .first()
    .click()
  await studio
    .getByRole('button', { name: /Flujo de bienvenida|Bienvenida/ })
    .first()
    .click()
  const add = studio.getByRole('button', { name: 'Módulo 0 (una sola vez por estudiante)' }).last()
  await add.click()
  const steps = studio.locator('ol[aria-label="Flujo de bienvenida"] > li')
  await expect(steps).toHaveCount(3)
  await expect(steps.nth(1)).toContainText('Pilares transversales')

  const picker = studio.getByLabel('Paquete SCORM del Módulo 0')
  // 109 tracks no completion.
  await picker.selectOption('109')
  await expect(studio.getByText(/no registra finalización/)).toBeVisible()
  await picker.selectOption('117')
  await expect(studio.getByText(/no registra finalización/)).toHaveCount(0)
  if (process.env.SHOTS)
    await page.locator('#frame-wrap iframe').screenshot({ path: `${process.env.SHOTS}/editor.png` })

  await add.click()
  await expect(studio.getByText('La bienvenida ya tiene el Módulo 0.')).toBeVisible()
})

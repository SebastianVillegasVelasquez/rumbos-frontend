import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, board } from './support.ts'
import { TrainerMock } from './trainerMock.ts'

// What nobody sees but a screen reader says: the language of the course's texts, the names of the
// controls, and where the keyboard is on the author's page.

const flowOf = (step: object) => ({
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: true,
  show: 'every_visit',
  steps: [
    { mandatory: true, revision: 1, title: 'Paso', ...step },
    {
      type: 'welcome',
      key: 'welcome001',
      title: 'Listo',
      mandatory: true,
      revision: 1,
      message: 'Fin.',
      buttonLabel: null,
    },
  ],
})

const load = async (page: Page, step: object) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcomeJson=${encodeURIComponent(JSON.stringify(flowOf(step)))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
}
const enter = (page: Page) => app(page).getByRole('button', { name: /^1/ }).first().click()
const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })

const exam = async (page: Page, context: BrowserContext) => {
  await new TrainerMock({}).install(context)
  await load(page, { type: 'assessment', key: 'check001', purpose: 'check_in' })
  await enter(page)
  await dialog(page).waitFor()
  await board(dialog(page))
  await dialog(page).getByRole('button', { name: 'Empezar la evaluación' }).click()
  await dialog(page).getByRole('button', { name: 'Empezar', exact: true }).click()
  await expect(
    dialog(page)
      .getByText(/Sección 1 de 5/)
      .first()
  ).toBeVisible({ timeout: 20_000 })
}

test('the English of the exam is read as English, and no field is', async ({ page, context }) => {
  await exam(page, context)
  await expect(dialog(page).getByRole('heading').locator('[lang=en]').first()).toHaveText(
    'Listening'
  )
  await expect(dialog(page).locator('.exam-choice [lang=en]').first()).toBeAttached()
  for (let section = 1; section <= 5; section++) {
    await dialog(page)
      .getByRole('button', { name: new RegExp(`^Sección ${section}:`) })
      .click()
    await expect(
      dialog(page)
        .getByText(new RegExp(`Sección ${section} de 5`))
        .first()
    ).toBeVisible()
    // The browser would check the spelling in English, and help with the answer.
    await expect(dialog(page).locator('[lang=en] :is(input, textarea)')).toHaveCount(0)
    await expect(dialog(page).locator(':is(input, textarea)[lang]')).toHaveCount(0)
  }
})

test('the progress of a level has a name', async ({ page }) => {
  await load(page, { type: 'html', key: 'page001', html: '<p>Hola</p>', css: '', ack: null })
  await expect(
    app(page).getByRole('progressbar', { name: 'Avance del nivel' }).first()
  ).toBeAttached()
})

test("the keyboard is seen on the author's page, the mouse leaves no mark", async ({ page }) => {
  await load(page, { type: 'html', key: 'page001', html: '<p>Hola</p>', css: '', ack: null })
  await enter(page)
  const frame = dialog(page).locator('iframe.flow-frame')
  const ring = () => frame.evaluate((node) => getComputedStyle(node).outlineStyle)
  await expect(frame).toBeVisible()
  await frame.click()
  expect(await ring()).toBe('none')
  await dialog(page).getByRole('heading').first().click()
  for (let i = 0; i < 12 && (await ring()) === 'none'; i++) await page.keyboard.press('Tab')
  expect(await ring()).toBe('solid')
})

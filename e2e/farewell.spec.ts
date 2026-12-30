import { expect, test, type Page } from '@playwright/test'
import { app, openMenu, setFrameSize, skipTour } from './support.ts'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'

// The last screen of the closing: the level the student finished and the way to the next one.

const common = { mandatory: true, revision: 1 }
const hello = {
  ...common,
  type: 'welcome',
  key: 'closhello1',
  title: '¡Llegaste al final!',
  message: 'Gracias por el viaje.',
  buttonLabel: null,
}

const farewell = (page: Page) => app(page).getByTestId('farewell')

const finish = async (
  page: Page,
  own: object,
  {
    status = 'passed',
    nextLevel = 'open',
  }: { status?: 'passed' | 'required'; nextLevel?: string } = {}
) => {
  const closing = {
    enabled: true,
    title: null,
    message: null,
    video: null,
    playOnEnter: null,
    show: 'always',
    steps: [hello],
    farewell: own,
  }
  await serveClosingStatus(page.context(), { value: closingStatus(status) })
  await page.goto('/mock-host/index.html')
  await page.locator('label:has-text("next level") select').selectOption(nextLevel)
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(
    `${base}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const congratulations = app(page).getByTestId('congratulations')
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.or(congratulations).first().waitFor({ timeout: 15_000 })
  if (await congratulations.isVisible()) await congratulations.getByRole('button').click()
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await enterFromCard(page)
  // The only step is also the last one.
  await app(page).getByRole('button', { name: 'Recoger recuerdos' }).first().click()
  await expect(farewell(page)).toBeVisible({ timeout: 20_000 })
}

test('a student who passed is sent to the course the author chose', async ({ page }, info) => {
  await finish(page, { level: 'A1', nextCourseId: 12 })
  const screen = farewell(page)
  await expect(screen.getByRole('heading', { name: '¡Completaste el nivel A1!' })).toBeFocused()
  await expect(screen.getByRole('listitem')).toHaveText([
    'A1: completado',
    'A2: tu próximo destino',
    'B1: más adelante',
    'B2: más adelante',
  ])
  await expect(screen.getByText('Curso 12')).toBeVisible()
  await screen.screenshot({ path: info.outputPath('a1.png') })
  await screen.getByRole('button', { name: 'Ir al nivel A2' }).click()
  await expect(page.getByText('Would go to the next level: course 12')).toBeVisible()
})

test('it can be opened again from the map menu', async ({ page }) => {
  await finish(page, { level: 'A1', nextCourseId: 12 })
  await farewell(page).getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(farewell(page)).toHaveCount(0)
  await skipTour(page)
  await openMenu(page)
  await app(page).getByRole('button', { name: 'Fin del nivel' }).click()
  await expect(farewell(page).getByRole('button', { name: 'Ir al nivel A2' })).toBeVisible()
})

test('without access to the next course there is only the way back to the map', async ({
  page,
}) => {
  await finish(page, { level: 'A2', title: 'Adiós, {curso}' }, { nextLevel: 'no access' })
  const screen = farewell(page)
  await expect(screen.getByRole('heading', { name: /^Adiós, (?!\{curso\})/ })).toBeVisible()
  await expect(screen.getByText('Tu próximo destino', { exact: true })).toBeVisible()
  await expect(screen.getByRole('button')).toHaveText(['Volver al mapa'])
  await screen.getByRole('button', { name: 'Volver al mapa' }).click()
  await expect(screen).toHaveCount(0)
})

test('the last level lights the four stamps and leads nowhere', async ({ page }, info) => {
  await finish(page, { level: 'B2', nextCourseId: 12 })
  const screen = farewell(page)
  await expect(screen.getByRole('heading', { name: '¡Completaste los 4 niveles!' })).toBeVisible()
  await expect(screen.getByRole('listitem')).toHaveText(
    ['A1', 'A2', 'B1', 'B2'].map((level) => `${level}: completado`)
  )
  await expect(screen.getByRole('button')).toHaveText(['Volver al mapa'])
  await screen.screenshot({ path: info.outputPath('b2.png') })
})

test('a student who did not pass is encouraged, not congratulated', async ({ page }) => {
  await finish(page, { level: 'B1', title: 'Felicitaciones' }, { status: 'required' })
  const screen = farewell(page)
  await expect(screen.getByRole('heading', { name: '¡Estás muy cerca!' })).toBeVisible()
  await expect(screen.getByText('Felicitaciones')).toHaveCount(0)
  await expect(screen.getByRole('button')).toHaveText(['Volver al mapa'])
  // Only a level that was passed keeps the way back to this screen.
  await screen.getByRole('button', { name: 'Volver al mapa' }).click()
  await skipTour(page)
  await openMenu(page)
  await expect(app(page).getByRole('button', { name: 'Misiones', exact: true })).toBeVisible()
  await expect(app(page).getByRole('button', { name: 'Fin del nivel' })).toHaveCount(0)
})

test('it fits a phone, upright and on its side', async ({ page }, info) => {
  await finish(page, { level: 'B1', nextCourseId: 12 })
  for (const [width, height] of [
    [360, 700],
    [740, 360],
  ]) {
    await setFrameSize(page, width, height)
    const screen = farewell(page)
    expect(await screen.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0)
    const go = screen.getByRole('button', { name: 'Ir al nivel B2' })
    await go.scrollIntoViewIfNeeded()
    await expect(go).toBeInViewport()
    await screen.screenshot({ path: info.outputPath(`${width}.png`) })
  }
})

for (const [level, tall] of [
  ['A2', '.fw-sail'],
  ['B1', '.fw-range path + path'],
  ['B2', '.fw-flag'],
]) {
  test(`${level}: the scene leaves the words alone in a low, wide window`, async ({
    page,
  }, info) => {
    await finish(page, { level, nextCourseId: 12 })
    await setFrameSize(page, 1376, 520)
    const screen = farewell(page)
    await screen.screenshot({ path: info.outputPath('low.png') })
    const box = async (selector: string) => (await screen.locator(selector).first().boundingBox())!
    const scene = await box(tall)
    for (const selector of [
      '.fw-message',
      '.fw-actions button',
      ...(level === 'B2' ? [] : ['.fw-ticket']),
    ]) {
      const words = await box(selector)
      const apart =
        scene.x >= words.x + words.width ||
        scene.x + scene.width <= words.x ||
        scene.y >= words.y + words.height ||
        scene.y + scene.height <= words.y
      expect(apart, `${tall} covers ${selector}`).toBe(true)
    }
  })
}

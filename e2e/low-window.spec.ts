import { expect, test, type Page } from '@playwright/test'
import { app, board, routeProvider, setStageSize } from './support.ts'
import { stubMedia } from './audioStub.ts'
import { TrainerMock } from './trainerMock.ts'

// What a low window used to cut or cover: the frame a laptop leaves under Moodle's own bars.

const LOW = [
  [1536, 675],
  [1366, 560],
  [1366, 480],
] as const

const base = { mandatory: true, revision: 1 }
const checkIn = {
  ...base,
  type: 'assessment',
  key: 'checkin001',
  title: 'Evaluación de entrada',
  purpose: 'check_in',
}
const video = {
  ...base,
  type: 'video',
  key: 'video00001',
  title: 'Video de bienvenida',
  video: { provider: 'youtube', videoId: 'jNQXAC9IVRw' },
  allowFallback: true,
}
const route = {
  ...base,
  type: 'route',
  key: 'route00001',
  title: 'Tu ruta',
  intro: 'Aprender un idioma es un proceso progresivo.',
  stops: Array.from({ length: 4 }, (_, i) => ({ title: `Parada ${i + 1}`, text: 'Explicación.' })),
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })

const open = async (page: Page, steps: object[], [width, height]: readonly [number, number]) => {
  const flow = { enabled: true, show: 'first_visit', playOnEnter: true, steps }
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  await dialog(page).waitFor()
  await setStageSize(page, width, height)
}

const box = (page: Page, selector: string) =>
  app(page)
    .locator(selector)
    .first()
    .evaluate((element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect()
      return { left, top, right, bottom }
    })

for (const size of LOW) {
  const name = size.join('x')

  test(`${name}: the button into the check-in is whole above the path`, async ({
    page,
    context,
  }, info) => {
    await stubMedia(context)
    await routeProvider(context, 'small')
    await open(page, [checkIn, video], size)
    await dialog(page).locator('.pass-stub button').click()
    const start = dialog(page).getByRole('button', { name: 'Comenzar evaluación' })
    await expect(start).toBeVisible()
    await page.waitForTimeout(900)
    await page.screenshot({ path: info.outputPath('pass.png') })
    const button = await start.boundingBox()
    const strip = await dialog(page).locator('.route-strip').boundingBox()
    expect(button!.y + button!.height).toBeLessThanOrEqual(strip!.y + 1)
  })

  test(`${name}: the name of the next stop is whole at the video`, async ({
    page,
    context,
  }, info) => {
    await stubMedia(context)
    await routeProvider(context, 'small')
    await open(page, [video, checkIn], size)
    await page.waitForTimeout(600)
    await page.screenshot({ path: info.outputPath('video.png') })
    expect((await box(page, '.route-tag')).bottom).toBeLessThanOrEqual(size[1] - 12)
  })
}

test('the end of the route is read on its evening sky', async ({ page, context }, info) => {
  await stubMedia(context)
  await routeProvider(context, 'small')
  await open(page, [route], LOW[0])
  for (let i = 2; i <= 4; i++) {
    await dialog(page)
      .getByRole('button', { name: new RegExp(`^Parada ${i}:`) })
      .click()
    await page.waitForTimeout(1300)
  }
  await page.screenshot({ path: info.outputPath('route.png') })
})

test('handing in the exam is confirmed in sight', async ({ page, context }, info) => {
  await new TrainerMock({}).install(context)
  await open(page, [checkIn], [1366, 480])
  await board(dialog(page))
  await dialog(page).getByRole('button', { name: 'Empezar la evaluación' }).click()
  await dialog(page).getByRole('button', { name: 'Empezar', exact: true }).click()
  for (let i = 0; i < 4; i++)
    await dialog(page).getByRole('button', { name: 'Siguiente sección' }).click()
  await dialog(page).getByRole('button', { name: 'Revisar y entregar' }).first().click()
  await dialog(page).getByRole('button', { name: 'Entregar', exact: true }).click()
  const confirm = dialog(page).getByRole('button', { name: 'Sí, entregar' })
  await expect(confirm).toBeVisible()
  await page.screenshot({ path: info.outputPath('confirm.png') })
  const button = await confirm.boundingBox()
  const footer = await dialog(page).locator('footer').boundingBox()
  expect(button!.y + button!.height).toBeLessThanOrEqual(footer!.y + 1)
  await confirm.click()
  await expect(dialog(page).getByRole('heading', { name: 'Tu punto de partida' })).toBeVisible()
  await page.screenshot({ path: info.outputPath('result.png') })
  const percents = dialog(page).locator('.exam-percent')
  for (const percent of await percents.all())
    expect(await percent.evaluate((node) => node.getClientRects().length)).toBe(1)
})

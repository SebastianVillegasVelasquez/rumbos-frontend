import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, routeProvider, setFrameSize } from './support.ts'
import { stubMedia } from './audioStub.ts'

// The corrections to the welcome flow: solid progress segments in every state and
// the card widths per step type. Layout only, like the other flow specs.

const flow = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: true,
  show: 'first_visit',
  steps: [
    {
      type: 'welcome',
      key: 'welcome001',
      title: 'Bienvenida',
      mandatory: true,
      revision: 1,
      message: 'Hola',
      buttonLabel: null,
    },
    {
      type: 'html',
      key: 'html00001',
      title: 'Reglas',
      mandatory: true,
      revision: 1,
      html: '<p>Reglas</p>',
      css: null,
      ack: { label: 'Acepto' },
      minSeconds: 0,
    },
    {
      type: 'video',
      key: 'video00001',
      title: 'Video',
      mandatory: false,
      revision: 1,
      video: { provider: 'youtube', videoId: 'jNQXAC9IVRw' },
      allowFallback: true,
    },
  ],
}

const open = async (page: Page, context: BrowserContext, size: readonly [number, number]) => {
  await stubMedia(context)
  await routeProvider(context, 'small')
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level
    .waitFor({ timeout: 5000 })
    .then(() => level.click())
    .catch(() => undefined)
  await app(page).getByRole('dialog').waitFor()
  await setFrameSize(page, size[0], size[1])
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })

test('every stop of the route shows its state', async ({ page, context }) => {
  await open(page, context, [1280, 720])
  const kinds = () =>
    dialog(page)
      .locator('.route-node')
      .evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.kind))
  // Step 1 current, steps 2 and 3 locked.
  expect(await kinds()).toEqual(['current', 'locked', 'locked'])

  await dialog(page)
    .getByRole('button', { name: /Empezar viaje|Continuar/ })
    .first()
    .click()
  // The states change when the traveller gets there.
  await expect.poll(kinds).toEqual(['done', 'current', 'locked'])
})

// The flow is a scene: it takes the whole window on every step, with no card
// margins around it, so wide screens are used.
const WINDOWS: Array<[number, number]> = [
  [1280, 800],
  [1920, 1080],
  [768, 1024],
  [360, 640],
]
for (const [w, h] of WINDOWS) {
  test(`the scene fills a ${w}x${h} window on every step`, async ({ page, context }) => {
    await open(page, context, [w, h])
    const card = () => dialog(page).locator('.flow-card')
    const size = async () => {
      const box = (await card().boundingBox())!
      return [Math.round(box.width), Math.round(box.height)]
    }
    expect(await size()).toEqual([w, h])
    await dialog(page)
      .getByRole('button', { name: /Empezar viaje|Continuar/ })
      .first()
      .click()
    expect(await size()).toEqual([w, h])
    await dialog(page).getByLabel('Acepto').check()
    await dialog(page).getByRole('button', { name: 'Continuar' }).click()
    await expect(dialog(page).getByRole('heading', { name: 'Video' })).toBeVisible()
    expect(await size()).toEqual([w, h])
  })
}

// While the flow has the whole window, the host's exit takes its top-right 64x64 corner.
for (const [w, h] of [...WINDOWS, [1101, 700], [1536, 679]] as const) {
  test(`the header leaves the host's corner free at ${w}x${h}`, async ({ page, context }) => {
    await open(page, context, [w, h])
    const sound = dialog(page).getByRole('button', { name: /sonido/i })
    await expect(sound).toBeVisible()
    const inCorner = await dialog(page)
      .locator('.flow-card-head button')
      .evaluateAll(
        (buttons) =>
          buttons.filter((button) => {
            const { right, top } = button.getBoundingClientRect()
            return right > innerWidth - 64 && top < 64
          }).length
      )
    expect(inCorner).toBe(0)
  })
}

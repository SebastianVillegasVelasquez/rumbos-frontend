import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, routeProvider, setFrameSize, setStageSize } from './support.ts'
import { stubMedia } from './audioStub.ts'

// The welcome flow drawn as a scene: the path is the only way forward, the route
// step is a landscape with any number of stops, the video takes the room the
// window gives, and nothing is cut at any size.

const base = { mandatory: true, revision: 1 }
const routeStep = (stops: number) => ({
  ...base,
  type: 'route',
  key: 'route00001',
  title: 'Antes de empezar',
  intro: 'Aprender un idioma es un proceso progresivo.',
  stops: Array.from({ length: stops }, (_, i) => ({
    title: `Parada número ${i + 1}`,
    text: `Explicación de la parada ${i + 1}.`,
  })),
})
const videoStep = {
  ...base,
  type: 'video',
  key: 'video00001',
  title: 'Video de bienvenida',
  video: { provider: 'youtube', videoId: 'jNQXAC9IVRw' },
  allowFallback: true,
  words: [{ text: 'Welcome', atSeconds: 5 }],
  question: {
    prompt: '¿Qué te gustaría hacer en inglés?',
    choices: ['Atender turistas', 'Guiar recorridos', 'Trabajar en hoteles'],
  },
}
const checkIn = (passBrand?: string) => ({
  ...base,
  type: 'assessment',
  key: 'checkin001',
  title: 'Evaluación de entrada',
  purpose: 'check_in',
  ...(passBrand ? { passBrand } : {}),
})

const open = async (
  page: Page,
  context: BrowserContext,
  steps: object[],
  [width, height]: readonly [number, number] = [1280, 720]
) => {
  await stubMedia(context)
  await routeProvider(context, 'small')
  await page.goto('/mock-host/index.html')
  const flow = { enabled: true, show: 'first_visit', playOnEnter: true, steps }
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  await dialog(page).waitFor()
  await setStageSize(page, width, height)
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })
const forward = (page: Page) =>
  dialog(page).getByRole('button', { name: /^(Continuar|Terminar|Empezar viaje)$/ })
const stop = (page: Page, n: number) =>
  dialog(page).getByRole('button', { name: new RegExp(`^Parada ${n}:`) })

// The box of an element inside the app, with entrance animations finished.
const box = (page: Page, selector: string) =>
  app(page)
    .locator(selector)
    .first()
    .evaluate((element) => {
      for (const animation of document.getAnimations())
        if ((animation as CSSAnimation).animationName === 'flow-step-in') animation.finish()
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect()
      return { left, top, right, bottom, width, height }
    })

const scrolled = (page: Page) =>
  app(page)
    .locator('.flow-card-scroll')
    .evaluate((s) => ({ x: s.scrollWidth - s.clientWidth, y: s.scrollHeight - s.clientHeight }))

// Every control outside the scroller must be whole inside the window, labels included.
const clipped = (page: Page) =>
  app(page)
    .locator('.flow-card')
    .evaluate((card) =>
      [...card.querySelectorAll<HTMLElement>('button, .route-tag')]
        .filter((e) => e.offsetParent && !e.closest('.flow-card-scroll'))
        .filter((e) => {
          const r = e.getBoundingClientRect()
          return r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1
        })
        .map((e) => e.getAttribute('aria-label') ?? e.textContent)
    )

test.describe('the path is the way forward', () => {
  test('there is no footer button; a gated circle does nothing', async ({ page, context }) => {
    await open(page, context, [routeStep(3), checkIn()])
    await expect(dialog(page).locator('footer')).toHaveCount(0)
    // The route draws its own path: the strip is hidden, so there is one path only.
    await expect(dialog(page).locator('.route-strip')).toBeHidden()
    const flag = dialog(page).locator('.route-road button').last()
    await expect(flag).toBeDisabled()

    await stop(page, 2).click()
    await expect(dialog(page).getByRole('heading', { name: 'Parada número 2' })).toBeVisible()
    await stop(page, 3).click()
    await expect(flag).toBeEnabled()
    await flag.click()
    await expect(dialog(page).getByText('Tu boleto está listo')).toBeVisible()
  })

  test('a step that must be completed keeps its circle shut', async ({ page, context }) => {
    const rules = {
      ...base,
      type: 'html',
      key: 'html00001',
      title: 'Reglas',
      html: '<p>Sé amable.</p>',
      ack: { label: 'Leí y acepto las reglas' },
      minSeconds: 0,
    }
    await open(page, context, [rules, checkIn()])
    await expect(forward(page)).toHaveAttribute('aria-disabled', 'true')
    await forward(page).click({ force: true })
    await expect(dialog(page).getByRole('heading', { name: 'Reglas' })).toBeVisible()
    await dialog(page).getByRole('checkbox', { name: 'Leí y acepto las reglas' }).check()
    await expect(forward(page)).toHaveAttribute('aria-disabled', 'false')
    await forward(page).press('Enter')
    await expect(dialog(page).getByText('Tu boleto está listo')).toBeVisible()
  })
})

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [320, 640],
  [375, 740],
  [768, 1024],
  [1280, 620],
  [1368, 842],
  [1920, 1080],
  [2560, 1080],
]

test.describe('the route step', () => {
  for (const count of [1, 2, 4, 8])
    for (const [width, height] of [SIZES[0], SIZES[3], SIZES[5]])
      test(`${count} stops at ${width}x${height}: one circle each, none overlapping or outside`, async ({
        page,
        context,
      }) => {
        await open(page, context, [routeStep(count)], [width, height])
        // A phone draws the road as a list down the screen; wider, as circles across it.
        const phone = width < 640
        const circles = dialog(page).locator(
          phone ? '.route-list button, .route-leave' : '.route-road button'
        )
        await expect(circles).toHaveCount(count + 1)
        await box(page, phone ? '.route-list' : '.route-road')
        const boxes = await circles.evaluateAll((list) =>
          list.map((e) => {
            const r = e.getBoundingClientRect()
            return {
              x: r.left + r.width / 2,
              y: r.top + r.height / 2,
              w: r.width,
              h: r.height,
              W: innerWidth,
            }
          })
        )
        for (const [i, a] of boxes.entries()) {
          expect(a.x - a.w / 2, `circle ${i + 1} off the left`).toBeGreaterThanOrEqual(0)
          expect(a.x + a.w / 2, `circle ${i + 1} off the right`).toBeLessThanOrEqual(a.W)
          for (const b of boxes.slice(i + 1))
            // The pinned button of a phone may pass over rows that scroll under it.
            if (!phone)
              expect(Math.hypot(a.x - b.x, a.y - b.y), 'two circles overlap').toBeGreaterThan(
                (a.w + b.w) / 2 - 2
              )
            else if (b !== boxes[boxes.length - 1])
              expect(Math.abs(a.y - b.y), 'two rows overlap').toBeGreaterThanOrEqual(
                (a.h + b.h) / 2 - 1
              )
        }
        expect((await scrolled(page)).x).toBeLessThanOrEqual(0)
      })
})

test.describe('the video step', () => {
  for (const size of SIZES)
    test(`${size[0]}x${size[1]}: the player, its button and the question fit together`, async ({
      page,
      context,
    }) => {
      const [width, height] = size
      await open(page, context, [videoStep, checkIn()], size)
      const player = await box(page, '.video-player')
      const panel = await box(page, '.video-aside-box')
      const title = await box(page, '.flow-title')
      expect((await scrolled(page)).x, 'sideways scroll').toBeLessThanOrEqual(0)
      expect(await clipped(page)).toEqual([])
      expect(player.width / player.height).toBeCloseTo(16 / 9, 1)

      if (width < 900) {
        expect(panel.top, 'the question is under the player').toBeGreaterThanOrEqual(player.bottom)
        return
      }
      expect(Math.abs(panel.height - player.height), 'same height').toBeLessThanOrEqual(2)
      expect(Math.abs(panel.top - player.top), 'same top').toBeLessThanOrEqual(2)
      expect(Math.abs(title.left - player.left), 'title over the player').toBeLessThanOrEqual(2)
      expect((await scrolled(page)).y, `scrolls at ${height} high`).toBeLessThanOrEqual(1)
      const enlarge = await box(page, '.video-under button')
      expect(enlarge.bottom, 'the enlarge button is cut').toBeLessThanOrEqual(
        (await box(page, '.flow-card-scroll')).bottom + 1
      )
    })

  test('the player grows with the screen', async ({ page, context }) => {
    await open(page, context, [videoStep], [1280, 720])
    const widths: number[] = []
    for (const [width, height] of [
      [1280, 720],
      [1920, 1080],
      [2560, 1440],
    ]) {
      await setFrameSize(page, width, height)
      widths.push((await box(page, '.video-player')).width)
    }
    expect(widths[1]).toBeGreaterThan(widths[0] * 1.3)
    expect(widths[2]).toBeGreaterThan(widths[1] * 1.2)
  })

  test('enlarging keeps the same player, and Escape closes only the pop-up', async ({
    page,
    context,
  }) => {
    await open(page, context, [videoStep])
    await dialog(page).getByRole('button', { name: 'Reproducir video' }).click()
    const frame = dialog(page).locator('iframe').first()
    await frame.evaluate((element) => element.setAttribute('data-same', 'yes'))

    await dialog(page).getByRole('button', { name: 'Agrandar video' }).click()
    const pop = await box(page, '.video-pop')
    const viewport = await app(page)
      .locator('body')
      .evaluate(() => ({ w: innerWidth, h: innerHeight }))
    expect(Math.round(pop.width)).toBe(viewport.w)
    expect(Math.round(pop.height)).toBe(viewport.h)
    await expect(frame).toHaveAttribute('data-same', 'yes')

    await page.keyboard.press('Escape')
    await expect(app(page).locator('.video-pop')).toHaveCount(0)
    await expect(dialog(page)).toBeVisible()

    await dialog(page).getByRole('button', { name: 'Agrandar video' }).click()
    await dialog(page).getByRole('button', { name: 'Cerrar', exact: true }).click()
    await expect(app(page).locator('.video-pop')).toHaveCount(0)
    await expect(frame).toHaveAttribute('data-same', 'yes')
  })

  test('the answers are named by their text and can be toggled', async ({ page, context }) => {
    await open(page, context, [videoStep])
    const choice = dialog(page).getByRole('button', { name: 'Guiar recorridos', exact: true })
    await expect(choice).toHaveAttribute('aria-pressed', 'false')
    await choice.click()
    await expect(choice).toHaveAttribute('aria-pressed', 'true')
    await choice.press('Space')
    await expect(choice).toHaveAttribute('aria-pressed', 'false')
  })
})

test.describe('the boarding pass', () => {
  for (const [brand, shown] of [
    [undefined, 'Región de los encuentros'],
    ['Academia del Puerto', 'Academia del Puerto'],
  ] as const)
    test(`prints "${shown}"`, async ({ page, context }) => {
      await open(page, context, [checkIn(brand)])
      await expect(dialog(page).getByText(shown, { exact: true })).toBeVisible()
    })

  for (const size of [SIZES[1], SIZES[4], SIZES[5]])
    test(`${size[0]}x${size[1]}: the plane flies above the title and the path is whole`, async ({
      page,
      context,
    }) => {
      await open(page, context, [checkIn()], size)
      const plane = await box(page, '.pass-plane')
      const title = await box(page, '.pass-sky h2')
      expect(plane.top).toBeLessThan(title.top)
      expect(plane.bottom).toBeLessThanOrEqual(title.top + 6)
      expect((await scrolled(page)).x).toBeLessThanOrEqual(0)
      expect(await clipped(page)).toEqual([])
    })
})

test('reduced motion: nothing loops', async ({ page, context }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await open(page, context, [routeStep(3)])
  const running = await app(page)
    .locator('.flow-card')
    .evaluate(() =>
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations === Infinity)
        .map((a) => (a as CSSAnimation).animationName)
    )
  expect(running).toEqual([])
})

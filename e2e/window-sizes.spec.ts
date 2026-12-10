import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app, routeProvider, setFrameSize } from './support.ts'
import { stubMedia } from './audioStub.ts'

// How much of the window the flow uses, from a phone to a large monitor: the card
// takes the stage up to its maximum, a document stretches down to the footer and is
// the only thing that scrolls, and the primary action stays in view, also at larger
// text.

const paragraph = 'Lee con calma cómo está organizado el curso antes de empezar. '.repeat(8)
const flow = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: true,
  show: 'first_visit',
  steps: [
    {
      type: 'html',
      key: 'html00001',
      title: 'Antes de empezar: tu ruta en Inglés A1',
      mandatory: true,
      revision: 1,
      html: `<p>${paragraph}</p>`.repeat(6),
      css: null,
      ack: { label: 'Leí y entiendo cómo funciona mi ruta' },
      minSeconds: 0,
    },
    {
      type: 'video',
      key: 'video00001',
      title: 'Mira cómo empezar',
      mandatory: false,
      revision: 1,
      video: { provider: 'youtube', videoId: 'jNQXAC9IVRw' },
      allowFallback: true,
    },
  ],
}

const SIZES: ReadonlyArray<readonly [number, number]> = [
  [1536, 735],
  [1366, 768],
  [1280, 720],
  [1920, 1080],
  [390, 844],
  [844, 390],
]
const MAX_W = 1440
const MAX_H = 1000

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })

const open = async (page: Page, context: BrowserContext, width: number, height: number) => {
  await stubMedia(context)
  await routeProvider(context, 'small')
  await page.setViewportSize({ width: 1400, height: 900 })
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level.waitFor({ timeout: 8000 })
  // The mandatory flow takes the host's full stage: the whole window.
  await page.setViewportSize({ width, height })
  await setFrameSize(page, width, height)
  await level.click()
  await dialog(page).waitFor()
}

const measure = (page: Page) =>
  app(page)
    .locator('body')
    .evaluate(async () => {
      await document.fonts.ready
      for (const animation of document.getAnimations())
        if ((animation as CSSAnimation).animationName === 'flow-step-in') animation.finish()
      const card = document.querySelector<HTMLElement>('.flow-card')!
      const scroller = card.querySelector<HTMLElement>('.flow-card-scroll')!
      const frame = card.querySelector<HTMLElement>('.flow-frame')
      const poster = card.querySelector<HTMLElement>('.flow-poster')
      const c = card.getBoundingClientRect()
      const f = card.querySelector('footer')!.getBoundingClientRect()
      return {
        vw: innerWidth,
        vh: innerHeight,
        cardW: c.width,
        cardH: c.height,
        frameH: frame?.getBoundingClientRect().height ?? 0,
        videoW: poster?.getBoundingClientRect().width ?? 0,
        overflow: scroller.scrollHeight - scroller.clientHeight,
        sideways: scroller.scrollWidth - scroller.clientWidth,
        footInView: f.top >= 0 && f.bottom <= innerHeight + 1,
      }
    })

for (const [width, height] of SIZES) {
  test(`${width}x${height}: the card uses the window and the document is the only scroll`, async ({
    page,
    context,
  }) => {
    await open(page, context, width, height)
    const m = await measure(page)
    expect([m.vw, m.vh]).toEqual([width, height])
    expect(m.cardW).toBeGreaterThanOrEqual(Math.min(width * 0.9, MAX_W))
    expect(m.cardH).toBeGreaterThanOrEqual(Math.min(height * 0.9, MAX_H))
    expect(m.overflow, 'the card scrolls around the document').toBeLessThanOrEqual(1)
    expect(m.sideways).toBeLessThanOrEqual(0)
    expect(m.footInView).toBe(true)
    // The case this was written for: a laptop reads through most of the window.
    if (width === 1536) expect(m.frameH).toBeGreaterThanOrEqual(m.cardH * 0.6)

    await app(page).locator('body').getByRole('checkbox').check()
    await dialog(page).getByRole('button', { name: 'Continuar' }).click()
    await dialog(page).locator('.flow-poster').waitFor()
    const video = await measure(page)
    expect(video.footInView).toBe(true)
    expect(video.sideways).toBeLessThanOrEqual(0)
    // Whole in the window, except on a phone in landscape, where the card scrolls.
    if (height >= 600) expect(video.overflow).toBeLessThanOrEqual(1)
    if (width >= 1280) expect(video.videoW).toBeGreaterThanOrEqual(560)
  })

  test(`${width}x${height} at 130% text: nothing is cut and the footer stays`, async ({
    page,
    context,
  }) => {
    await open(page, context, width, height)
    await app(page)
      .locator('body')
      .evaluate(() => {
        document.documentElement.style.fontSize = '130%'
      })
    await page.waitForTimeout(200)
    const m = await measure(page)
    expect(m.sideways).toBeLessThanOrEqual(0)
    expect(m.footInView).toBe(true)
    // Short of room, the card may scroll; with a laptop's height it need not.
    if (height >= 700) expect(m.overflow).toBeLessThanOrEqual(1)
  })
}

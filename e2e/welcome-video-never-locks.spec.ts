import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { app } from './support.ts'
import { stubMedia } from './audioStub.ts'

// The welcome video never holds "Continuar", whatever the player does. The provider's
// player page is answered at the provider's own origin, so the app's origin and source
// checks stay real; the stand-in page posts what YouTube posts (or nothing at all).

const flow = () => ({
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: true,
  show: 'first_visit',
  steps: [
    {
      type: 'video',
      key: 'video0001',
      title: 'Mira el video',
      mandatory: true,
      revision: 1,
      video: { provider: 'youtube', videoId: 'jNQXAC9IVRw' },
      allowFallback: false,
    },
  ],
})

const PLAYER: Record<string, string> = {
  ends: `
    const post = (o) => parent.postMessage(JSON.stringify(o), '*')
    post({ event: 'onReady', info: null })
    post({ event: 'onStateChange', info: 1 })
    setTimeout(() => post({ event: 'onStateChange', info: 0 }), 600)`,
  loops: `
    const post = (o) => parent.postMessage(JSON.stringify(o), '*')
    post({ event: 'onReady', info: null })
    post({ event: 'onStateChange', info: 1 })`,
  silent: '',
  errors: `parent.postMessage(JSON.stringify({ event: 'onError', info: 150 }), '*')`,
}

const open = async (page: Page, context: BrowserContext, scenario: string) => {
  await stubMedia(context)
  await context.route('https://www.youtube-nocookie.com/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><body style="margin:0;background:#222"><script>${PLAYER[scenario]}</script>`,
    })
  )
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcomeJson=${encodeURIComponent(JSON.stringify(flow()))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  await level
    .waitFor({ timeout: 5000 })
    .then(() => level.click())
    .catch(() => undefined)
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Bienvenida', exact: true })
const next = (page: Page) =>
  dialog(page).getByRole('button', { name: /^(Continuar|Terminar|Empezar viaje)$/ })

test.describe('welcome video never locks', () => {
  for (const scenario of ['ends', 'loops', 'silent', 'errors']) {
    test(`player "${scenario}": Continuar is open before and after play, with no way out to offer`, async ({
      page,
      context,
    }) => {
      await open(page, context, scenario)
      await expect(next(page)).toHaveAttribute('aria-disabled', 'false')
      await dialog(page)
        .getByRole('button', { name: /Reproducir/ })
        .click()
      await page.waitForTimeout(1500)
      await expect(next(page)).toHaveAttribute('aria-disabled', 'false')
      await expect(dialog(page).getByRole('button', { name: /problemas/i })).toHaveCount(0)
    })
  }
})

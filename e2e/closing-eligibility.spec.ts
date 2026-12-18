import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { closingCard, closingStatus } from './closingStatus.ts'
import { app } from './support.ts'

// The "Continuar al cierre" card from the backend's derived eligibility (contract C6, proposed):
// read on entry, after an activity closes (fresh, a short retry) and when the tab comes back.
// The backend is a spec-checked mock whose answer can change with time; Moodle is the mock host.
// The host's "Overlay open / close" buttons stand for an activity opened and closed.

const htmlStep = (key: string, title: string) => ({
  type: 'html',
  key,
  title,
  mandatory: true,
  revision: 1,
  html: `<p>${title}</p>`,
  css: null,
  ack: null,
  minSeconds: 0,
})

const closing = {
  enabled: true,
  title: null,
  message: null,
  video: null,
  playOnEnter: null,
  show: 'always',
  steps: [
    htmlStep('closehtml1', 'Lo que lograste'),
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

// Observe mode, check-in not taken: the case that never got the card from the client's own
// reading of the content.
const body = (state: string, remaining = 0) =>
  closingStatus('required', {
    observe: true,
    checkin: 'not_taken',
    eligibility: { state, remaining },
  })

interface Backend {
  // What the next read answers.
  answer: () => { status: number; body?: object }
  reads: { fresh: boolean; at: number }[]
}

const serve = async (context: BrowserContext, backend: Backend) => {
  await context.route(/\/trainer\/closing(\?.*)?$/, (route) => {
    const url = new URL(route.request().url())
    backend.reads.push({ fresh: url.searchParams.get('fresh') === '1', at: Date.now() })
    const { status, body: json } = backend.answer()
    return route.fulfill({
      status,
      contentType: 'application/json',
      body: JSON.stringify(json ?? { error: 'down' }),
    })
  })
}

const visit = async (page: Page) => {
  await page.goto('/mock-host/index.html')
  const input = page.locator('label:has-text("app URL") input')
  const base = (await input.inputValue()).split('?')[0]
  await input.fill(
    `${base}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  const level = app(page).getByRole('button', { name: /^1/ }).first()
  const onLevel = app(page).locator('[data-hud-dim]')
  await expect(level.or(onLevel).first()).toBeVisible({ timeout: 15_000 })
  if (!(await onLevel.isVisible())) await level.click()
}

// An activity opened and closed above the app, with no host refresh after it.
const activityClosed = async (page: Page) => {
  await page.getByRole('button', { name: 'Overlay open', exact: true }).click()
  await page.getByRole('button', { name: 'Overlay close, no state', exact: true }).click()
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })
const hudButton = (page: Page) => app(page).getByRole('button', { name: 'Cierre', exact: true })

test.describe('eligibility on entry', () => {
  test('everything already complete: the card, with no activity touched', async ({
    page,
    context,
  }) => {
    const backend: Backend = {
      reads: [],
      answer: () => ({ status: 200, body: body('eligible') }),
    }
    await serve(context, backend)
    await visit(page)
    const card = closingCard(page)
    await expect(card).toBeVisible({ timeout: 20_000 })
    // Spoken when it appears, reachable and operable from the keyboard, never over the map.
    await expect(card).toHaveAttribute('role', 'status')
    await expect(dialog(page)).toHaveCount(0)
    await expect(hudButton(page)).toHaveCount(0)
    expect(backend.reads.every((read) => !read.fresh)).toBe(true)
    // The course's welcome bubble opens by itself and is modal: the card waits behind it.
    const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
    await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
    await card.getByRole('button', { name: 'Continuar al cierre' }).press('Enter')
    await expect(dialog(page)).toBeVisible()
  })

  test('closing the browser and coming back: the card again, every load', async ({
    page,
    context,
  }) => {
    const backend: Backend = {
      reads: [],
      answer: () => ({ status: 200, body: body('eligible') }),
    }
    await serve(context, backend)
    await visit(page)
    await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
    await page.goto('about:blank')
    await visit(page)
    await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
  })

  test('content left or nothing to close: no card', async ({ page, context }) => {
    let state = 'content_incomplete'
    const backend: Backend = {
      reads: [],
      answer: () => ({ status: 200, body: body(state, state === 'content_incomplete' ? 2 : 0) }),
    }
    await serve(context, backend)
    await visit(page)
    await expect(
      app(page).getByRole('button', { name: 'Menú del mapa', exact: true })
    ).toBeVisible()
    await page.waitForTimeout(2500)
    await expect(closingCard(page)).toHaveCount(0)
    state = 'not_configured'
    await activityClosed(page)
    await page.waitForTimeout(1500)
    await expect(closingCard(page)).toHaveCount(0)
  })

  test('finished with a closing step still to do: the card stays', async ({ page, context }) => {
    const backend: Backend = {
      reads: [],
      answer: () => ({ status: 200, body: body('finished') }),
    }
    await serve(context, backend)
    // Moodle has no closing step recorded.
    await visit(page)
    await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
    await expect(dialog(page)).toHaveCount(0)
  })
})

test.describe('the last activity completes while the app is open', () => {
  test('the card appears after the close once Moodle catches up, without a reload', async ({
    page,
    context,
  }) => {
    let closedAt: number | null = null
    // Moodle registers the completion about 4 s after the activity closes.
    const backend: Backend = {
      reads: [],
      answer: () => ({
        status: 200,
        body:
          closedAt !== null && Date.now() - closedAt >= 4000
            ? body('eligible')
            : body('content_incomplete', 1),
      }),
    }
    await serve(context, backend)
    await visit(page)
    await expect(
      app(page).getByRole('button', { name: 'Menú del mapa', exact: true })
    ).toBeVisible()
    await page.waitForTimeout(1500)
    await expect(closingCard(page)).toHaveCount(0)
    const before = backend.reads.length
    closedAt = Date.now()
    await activityClosed(page)
    await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
    const after = backend.reads.slice(before)
    // Fresh reads only after the close, a bounded handful (the host's own state refresh adds a
    // plain one or two), and then it stops: not a loop.
    const fresh = after.filter((read) => read.fresh).length
    expect(fresh).toBeGreaterThan(1)
    expect(fresh).toBeLessThanOrEqual(4)
    await page.waitForTimeout(16_000)
    expect(backend.reads.length - before).toBeLessThanOrEqual(7)
  })
})

test.describe('the completion cannot be read', () => {
  test('no card and no error text, then the next trigger recovers', async ({ page, context }) => {
    let down = true
    const backend: Backend = {
      reads: [],
      answer: () => (down ? { status: 503 } : { status: 200, body: body('eligible') }),
    }
    await serve(context, backend)
    await visit(page)
    await expect(
      app(page).getByRole('button', { name: 'Menú del mapa', exact: true })
    ).toBeVisible()
    await page.waitForTimeout(2500)
    await expect(closingCard(page)).toHaveCount(0)
    await expect(app(page).getByRole('alert')).toHaveCount(0)
    down = false
    await activityClosed(page)
    await expect(closingCard(page)).toBeVisible({ timeout: 20_000 })
  })
})

test.describe('a passed check-in', () => {
  test('congratulated first, then the card; the journey is as it was', async ({
    page,
    context,
  }) => {
    const passed = closingStatus('not_required_passed_checkin', {
      observe: true,
      eligibility: { state: 'eligible' },
    })
    await serve(context, { reads: [], answer: () => ({ status: 200, body: passed }) })
    await visit(page)
    await expect(app(page).getByTestId('congratulations')).toBeVisible({ timeout: 20_000 })
    await expect(closingCard(page)).toHaveCount(0)
    await app(page).getByTestId('congratulations').getByRole('button').first().click()
    await expect(dialog(page)).toBeVisible()
  })
})

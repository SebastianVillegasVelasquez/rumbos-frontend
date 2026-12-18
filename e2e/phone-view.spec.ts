import { expect, test, type Page } from '@playwright/test'
import { app, skipTour } from './support.ts'
import { closingStatus, enterFromCard, serveClosingStatus } from './closingStatus.ts'

// The phone view (under 640 px): pinned header, one wide way forward, nothing off the side.

const common = { mandatory: true, revision: 1 }
const note = (key: string, title: string) => ({
  ...common,
  type: 'html',
  key,
  title,
  html: `<p>${title}: contenido.</p>`,
  css: null,
  ack: null,
  minSeconds: 0,
})
const hello = {
  ...common,
  type: 'welcome',
  key: 'closhello1',
  title: '¡Llegaste al final!',
  message: 'Recoge tus recuerdos.',
  buttonLabel: null,
}

const dialog = (page: Page) => app(page).getByRole('dialog', { name: 'Cierre', exact: true })

const open = async (page: Page, steps: object[]) => {
  const closing = {
    enabled: true,
    title: null,
    message: null,
    video: null,
    playOnEnter: null,
    show: 'always',
    steps,
  }
  await serveClosingStatus(page.context(), { value: closingStatus('required') })
  await page.goto('/mock-host/index.html')
  await page.locator('label:has-text("frame") select').first().selectOption('phone')
  const input = page.locator('label:has-text("app URL") input')
  const current = await input.inputValue()
  await input.fill(
    `${current.split('?')[0]}?mockStableIds=1&mockWelcome=disabled&mockClosingJson=${encodeURIComponent(JSON.stringify(closing))}`
  )
  await page.getByRole('button', { name: '(Re)load app' }).click()
  await app(page).getByRole('button', { name: /^1/ }).first().click()
  const bubble = app(page).getByRole('dialog', { name: 'Bienvenida al curso' })
  await bubble.waitFor({ timeout: 8000 })
  await bubble.getByRole('button', { name: 'Cerrar' }).first().click()
  await skipTour(page)
  await expect(app(page).getByRole('dialog')).toHaveCount(0)
  await enterFromCard(page)
  await expect(dialog(page)).toBeVisible()
}

const fits = async (page: Page) => {
  const flow = dialog(page)
  const header = (await flow.locator('.flow-card-head').boundingBox())!
  const frame = (await page.locator('#frame-wrap iframe').boundingBox())!
  expect(header.y).toBeGreaterThanOrEqual(frame.y - 1)
  expect(
    await flow.evaluate((el) =>
      [...el.querySelectorAll('.cv, .flow-card')].map((box) => box.scrollWidth - box.clientWidth)
    )
  ).toEqual([0, 0])
}

test('the closing on a phone: header in place, a wide button, no sideways scroll', async ({
  page,
}) => {
  await open(page, [hello, note('closenote1', 'Tu guía'), note('closenote2', 'Audiolibro')])
  const flow = dialog(page)
  const forward = flow.getByRole('button', { name: 'Recoger recuerdos' })
  await expect(forward).toBeVisible()
  await fits(page)
  expect((await forward.boundingBox())!.width).toBeGreaterThan(300)
  await forward.click()
  const save = flow.getByRole('button', { name: 'Guardar en mi maleta' })
  await save.click()
  await expect(save).toBeHidden()
  await fits(page)
})

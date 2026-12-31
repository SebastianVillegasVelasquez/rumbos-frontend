import { expect, test } from '@playwright/test'
import { app, setFrameSize } from './support.ts'

// In fullscreen the app draws the accessibility buttons of the site. They keep the site's
// institutional look, whatever the colors of the level.
for (const [name, size] of [
  ['desktop', [1536, 560]],
  ['phone', [360, 640]],
] as const)
  test(`the accessibility bar looks like the site's (${name})`, async ({ page }, info) => {
    await page.goto('/mock-host/index.html')
    await setFrameSize(page, size[0], size[1])
    await page.locator('#frame-wrap').scrollIntoViewIfNeeded()
    await expect(app(page).getByRole('button', { name: /^1/ }).first()).toBeVisible()
    await page.evaluate(() => {
      const frame = document.querySelector('iframe')!.contentWindow!
      frame.postMessage({ type: 'rumbos:host-fullscreen', v: 1, on: true }, '*')
      frame.postMessage(
        { type: 'rumbos:host-display-prefs', v: 1, fontScale: 1, contrast: false },
        '*'
      )
    })
    const bar = app(page).getByRole('group', { name: 'Accesibilidad' })
    await expect(bar).toHaveCSS('background-color', 'rgb(0, 72, 132)')
    if (name === 'phone') await bar.getByRole('button', { name: 'Accesibilidad' }).click()
    for (const label of ['Alto contraste', 'Reducir el texto', 'Aumentar el texto']) {
      const button = bar.getByRole('button', { name: label, exact: true })
      await expect(button).toBeVisible()
      const box = (await button.boundingBox())!
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
    }
    await page.locator('#frame-wrap iframe').screenshot({ path: info.outputPath('bar.png') })
  })

test('the app draws no bar when the site keeps its own in sight', async ({ page }) => {
  await page.goto('/mock-host/index.html')
  await expect(app(page).getByRole('button', { name: /^1/ }).first()).toBeVisible()
  const send = (extra: object) =>
    page.evaluate((extra) => {
      const frame = document.querySelector('iframe')!.contentWindow!
      frame.postMessage({ type: 'rumbos:host-fullscreen', v: 1, on: true }, '*')
      frame.postMessage(
        { type: 'rumbos:host-display-prefs', v: 1, fontScale: 1, contrast: true, ...extra },
        '*'
      )
    }, extra)
  const bar = app(page).getByRole('group', { name: 'Accesibilidad' })
  await send({})
  await expect(bar).toBeVisible()
  await send({ hostBar: true })
  await expect(bar).toHaveCount(0)
  await expect(app(page).locator('html')).toHaveClass(/high-contrast/)
})

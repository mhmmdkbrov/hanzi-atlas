import { expect, test } from '@playwright/test'
import { onboard } from './helpers'

test('mobile navigation drawer and touch-sized targets', async ({ page }) => {
  await onboard(page)
  const menu = page.getByRole('button', { name: 'Open navigation' })
  await expect(menu).toBeVisible()
  const box = await menu.boundingBox()
  expect(box!.width).toBeGreaterThanOrEqual(44)
  await menu.click()
  const dialog = page.getByRole('dialog', { name: 'Navigation' })
  await dialog.getByRole('link', { name: 'Writing Studio' }).click()
  await expect(page.getByRole('heading', { name: /Writing Studio/ })).toBeVisible()
  await expect(dialog).toBeHidden()
  // no horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

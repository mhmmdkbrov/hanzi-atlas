import { expect, type Page } from '@playwright/test'

/** Fresh learner: complete onboarding with HSK 2021 level 1. */
export async function onboard(page: Page) {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: /Welcome to Hanzi Atlas/ })).toBeVisible()
  await page.getByRole('button', { name: /HSK 2021 Proficiency Standard/ }).click()
  await page.getByRole('button', { name: 'Start learning' }).click()
  await expect(page.getByRole('heading', { name: /Today/ })).toBeVisible()
}

/**
 * Walk through a lesson without knowing the answers: picks the first option for
 * choice questions, types a (usually wrong) pinyin, and reveals strokes in writing steps.
 */
export async function completeLesson(page: Page) {
  for (let guard = 0; guard < 80; guard++) {
    if (await page.getByText('Lesson complete').isVisible()) return
    const reveal = page.getByRole('button', { name: 'Reveal next stroke' })
    while (await reveal.isVisible()) {
      await reveal.click()
      await page.waitForTimeout(150)
    }
    const choices = page.getByRole('group', { name: 'Answer choices' })
    if (await choices.isVisible()) {
      const first = choices.getByRole('button').first()
      if (await first.isEnabled()) await first.click()
    }
    const py = page.getByLabel('Pinyin with tones')
    if ((await py.isVisible()) && (await py.isEditable())) {
      await py.fill('a1')
      await page.getByRole('button', { name: 'Check' }).click()
    }
    const cont = page.getByRole('button', { name: /^(Continue|Finish)/ })
    await expect(cont).toBeEnabled({ timeout: 15_000 })
    await cont.click()
  }
  throw new Error('lesson did not finish')
}

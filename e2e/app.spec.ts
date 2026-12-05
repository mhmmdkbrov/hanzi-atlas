import { expect, test } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { completeLesson, onboard } from './helpers'

test('onboarding leads to a dashboard with a real plan', async ({ page }) => {
  await onboard(page)
  await expect(page.getByText(/Learn \d+ new words?/)).toBeVisible()
  await expect(page.getByText('HSK 2021 level 1')).toBeVisible()
})

test('vocabulary search by pinyin, numeric pinyin and English', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/vocabulary')
  const search = page.getByRole('searchbox', { name: 'Search vocabulary' })
  for (const q of ['xie xie', 'xie4xie5', 'xièxie']) {
    await search.fill(q)
    await expect(page.getByRole('listitem').first()).toContainText('谢谢')
  }
  await search.fill('thank')
  await expect(page.getByRole('list', { name: 'Search results' })).toContainText('谢谢')
  await page.getByRole('listitem').filter({ hasText: '谢谢' }).first().click()
  await expect(page).toHaveURL(/vocabulary\/%E8%B0%A2%E8%B0%A2|vocabulary\/谢谢/)
  await expect(page.getByText('to thank').first()).toBeVisible()
})

test('character page shows components, stroke data and labelled etymology', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/characters/%E4%BC%91')
  await expect(page.getByRole('heading', { name: /Character 休/ })).toBeVisible()
  await expect(page.getByRole('link', { name: '亻' }).first()).toBeVisible()
  await expect(page.getByRole('link', { name: '木' }).first()).toBeVisible()
  await expect(page.getByText(/not a verified scholarly account/)).toBeVisible()
  // Hanzi Writer renders an SVG once stroke data loads
  await expect(page.getByRole('img', { name: 'Stroke order of 休' }).locator('svg')).toBeVisible()
})

test('a lesson creates skill cards that show up in the Review Center', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/path')
  await page.getByRole('radio', { name: '1' }).click()
  await page.getByRole('button', { name: 'Start lesson' }).click()
  await completeLesson(page)
  await page.getByRole('button', { name: 'Back to the path' }).click()
  await page.goto('./#/review')
  const studied = page.getByText('Cards studied').locator('..')
  await expect(studied).not.toContainText(/^Cards studied0$/)
  await page.goto('./#/analytics')
  await expect(page.getByText('Reviews · 30 days')).toBeVisible()
})

test('theme choice persists after reload', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/settings')
  await page.getByRole('button', { name: /Imperial Ink/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ink')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ink')
  await page.getByRole('button', { name: /Midnight Dynasty/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'midnight')
})

test('backup export and restore', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/characters/%E4%BC%91')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await page.goto('./#/settings')
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export backup (JSON)' }).click()])
  const file = await download.path()
  expect(download.suggestedFilename()).toMatch(/hanzi-atlas-backup-\d{4}-\d{2}-\d{2}\.json/)

  page.on('dialog', (d) => void d.accept())
  await page.getByText('Danger zone').click()
  await page.getByRole('button', { name: 'Delete all learning data' }).click()
  await expect(page.getByText('All learning data deleted.')).toBeVisible()

  await page.locator('input[type=file]').setInputFiles(file)
  await expect(page.getByText(/Restored \d+ rows/)).toBeVisible()
  await page.goto('./#/my-dictionary')
  await expect(page.getByText('to rest').first()).toBeVisible()
})

test('cinema mode searches imported subtitles by hanzi and pinyin', async ({ page }) => {
  await onboard(page)
  await page.goto('./#/cinema')
  await page.locator('input[type=file]').setInputFiles({
    name: 'demo.srt',
    mimeType: 'text/plain',
    buffer: Buffer.from('1\n00:00:01,000 --> 00:00:02,000\n你好！\n\n2\n00:00:03,000 --> 00:00:04,000\n我不知道。\n'),
  })
  await expect(page.getByText('demo.srt')).toBeVisible()
  const search = page.getByRole('searchbox', { name: 'Search subtitles' })
  await search.fill('不知道')
  await expect(page.getByText('1 scene · hanzi search')).toBeVisible()
  await search.fill('ni hao')
  await expect(page.getByText('1 scene · pinyin search')).toBeVisible()
  await expect(page.getByRole('link', { name: 'YouGlish' })).toHaveAttribute('href', /youglish\.com/)
})

test('works offline after the first visit', async ({ page, context }) => {
  await onboard(page)
  await page.goto('./#/vocabulary')
  await page.getByRole('searchbox', { name: 'Search vocabulary' }).fill('bu ke qi')
  await expect(page.getByRole('listitem').first()).toContainText('不客气')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // reload once so the service worker controls the page and caches datasets
  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Search vocabulary' })).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('searchbox', { name: 'Search vocabulary' })).toBeVisible()
  await page.getByRole('searchbox', { name: 'Search vocabulary' }).fill('xie xie')
  await expect(page.getByRole('listitem').first()).toContainText('谢谢')
})

for (const path of ['', '#/vocabulary', '#/characters/%E4%BC%91', '#/settings', '#/writing', '#/review']) {
  test(`no serious accessibility violations: ${path || 'dashboard'}`, async ({ page }) => {
    await onboard(page)
    await page.goto(`./${path}`)
    await page.waitForTimeout(800)
    // hovered rows use a darker background; check contrast in that state too
    if (path === '#/vocabulary') await page.getByRole('listitem').first().hover()
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    expect(serious.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
  })
}

for (const theme of ['Midnight Dynasty', 'Imperial Ink']) {
  test(`no serious accessibility violations in ${theme}`, async ({ page }) => {
    await onboard(page)
    await page.goto('./#/settings')
    await page.getByRole('button', { name: new RegExp(theme) }).click()
    for (const path of ['', '#/vocabulary?q=xue', '#/characters/%E5%A5%BD']) {
      await page.goto(`./${path}`)
      await page.waitForTimeout(800)
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze()
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
      expect(serious.map((v) => `${path} ${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)).toEqual([])
    }
  })
}

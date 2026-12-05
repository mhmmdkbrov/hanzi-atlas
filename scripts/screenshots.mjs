// Captures README screenshots from a running preview server (dev-time only).
// Usage: npm run build && npx vite preview --port 4180   (then)   node scripts/screenshots.mjs
import { chromium } from '@playwright/test'
import { mkdir } from 'node:fs/promises'

const BASE = process.env.BASE ?? 'http://localhost:4180/'
await mkdir('docs/screenshots', { recursive: true })
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 1 })

await page.goto(BASE)
await page.getByRole('button', { name: /HSK 2021 Proficiency Standard/ }).click()
await page.getByRole('button', { name: 'Start learning' }).click()
await page.getByRole('heading', { name: /Today/ }).waitFor()

const theme = async (name) => {
  await page.goto(`${BASE}#/settings`)
  await page.getByRole('button', { name: new RegExp(name) }).click()
  await page.waitForTimeout(400)
}
const shot = async (path, file, wait = 1200) => {
  await page.goto(`${BASE}${path}`)
  await page.waitForTimeout(wait)
  await page.screenshot({ path: `docs/screenshots/${file}.png` })
  console.log('saved', file)
}

await shot('', 'dashboard-porcelain')
await shot('#/characters/%E4%BC%91', 'character-lab-porcelain', 2500)
await theme('Imperial Ink')
await shot('#/characters/%E5%A5%BD', 'character-lab-ink', 2500)
await shot('#/path', 'learning-path-ink')
await theme('Midnight Dynasty')
await shot('#/vocabulary?q=xue%20xi', 'vocabulary-midnight', 1800)
await shot('#/writing?char=%E5%AD%A6', 'writing-studio-midnight', 2500)
await shot('#/tones', 'tone-trainer-midnight')
await theme('Porcelain Light')
await browser.close()

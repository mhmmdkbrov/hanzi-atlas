// Renders the PWA icons from an inline SVG using Playwright's Chromium (dev-time only).
import { chromium } from '@playwright/test'
import { writeFile } from 'node:fs/promises'

const svg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
<rect width="64" height="64" fill="#F7F3EA"/>
<rect x="8" y="8" width="48" height="48" rx="3" fill="none" stroke="#A8362A" stroke-width="3.5"/>
<text x="32" y="44" font-size="30" text-anchor="middle" fill="#A8362A" font-family="'Noto Serif SC','SimSun','Songti SC',serif" font-weight="700">图</text></svg>`

const browser = await chromium.launch()
const page = await browser.newPage()
for (const size of [192, 512]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<html><body style="margin:0">${svg(size)}</body></html>`)
  await writeFile(`public/icon-${size}.png`, await page.screenshot({ omitBackground: false }))
}
await browser.close()
console.log('icons written')

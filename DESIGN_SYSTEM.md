# Design System

## Direction

Editorial, paper-first, calm. The learning content (a character, a sentence) is always
the largest and highest-contrast thing on screen. The rest is quiet typography,
hairline rules and generous whitespace. Cultural motifs (seal stamps, mountain
silhouettes, bamboo, ink washes) are used sparingly as accents, never behind content.

Avoid: gradient cards, glows, stacked shadows, pill-everything, emoji decoration, chart
junk.

## Typography

| Role | Font | Notes |
|---|---|---|
| Learning hanzi (display) | Noto Serif SC (variable) | Large character displays, headings in Chinese |
| UI + body (Chinese & Latin) | Noto Sans SC (variable) | All UI text, definitions, sentences |
| Pinyin | Noto Sans SC, tabular, slightly letter-spaced | Tone marks must render correctly (ǚ ǜ) |

Fonts are self-hosted through `@fontsource-variable` (SIL OFL 1.1). Variable fonts: one
set of unicode-range slices serves every weight, and the browser only downloads the
slices for glyphs it actually shows (measured: 88 KB gzip of CSS declarations).
Fallback stack: `"PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif`.

Scale (rem): 0.75 · 0.875 · 1 · 1.125 · 1.375 · 1.75 · 2.25 · 3 · 4.5 · 7 (hanzi hero).

## Spacing & shape

4-px base: 4, 8, 12, 16, 24, 32, 48, 64. Radius: 2px (inputs, cards), 999px only for
status dots. Borders: 1px hairline in `--line`. Elevation: one level only (`--shadow`,
very soft), used for popovers and the floating session bar.

## Semantic tokens

All components use semantic CSS variables, never raw colours:

```
--bg --surface --surface-2 --ink --ink-2 --ink-3 --line
--accent (primary action) --accent-ink (text on accent)
--jade (success / known) --cinnabar (error / seal) --gold (highlight / streak)
--tone-1 --tone-2 --tone-3 --tone-4 --tone-5 (tone colours, colour-blind checked)
--focus --shadow --paper-texture
```

## Themes

| Token | Porcelain Light | Midnight Dynasty | Imperial Ink |
|---|---|---|---|
| bg | #F7F3EA ivory | #15171A charcoal | #EEE7D6 aged rice paper |
| surface | #FDFBF6 | #1D2024 | #F6F1E4 |
| ink | #1B1A17 | #ECE7DC | #191714 |
| accent | #A8362A muted cinnabar | #6FA58E muted jade | #23211D ink |
| cinnabar | #A8362A | #C8574A | #B23A2B (seal red) |
| jade | #3F7A63 | #6FA58E | #3D6B57 |
| gold | #9C7A2E | #C9A55A antique gold | #8A6A2A |

Imperial Ink adds a faint SVG mountain silhouette at the page bottom, a bamboo hairline
motif in the sidebar, and seal-style badges. Porcelain adds a subtle paper-grain
texture (an inline SVG noise filter, ~1 KB). Midnight has no texture.

All text/background pairs target WCAG AA (4.5:1 for body, 3:1 for large text). Checked
with axe-core in the Playwright suite (all three themes) and by computing token
contrast during development; the tone-2 colour was darkened after axe flagged it.

## Tone colours

T1 red, T2 amber, T3 green, T4 blue, T5 (neutral) grey. Tone colour is never the only signal: a tone number
or contour glyph is always available.

## Motion

Motion is used for state changes only: card flip, stroke animation, theme cross-fade
(200 ms). `prefers-reduced-motion` disables decorative motion and shortens transitions
to 0 ms; stroke animation still runs at the learner's chosen speed because it is content.

## Components (src/design)

Button (primary / quiet / danger), IconButton, Card (flat, hairline), Seal (red square
stamp label), Tabs, Segmented, Toggle, ProgressRing, Meter, Tag (HSK level, status),
EmptyState, Kbd, Dialog, Toast, HanziDisplay, PinyinText (tone-coloured), AudioButton
(shows provider label), WritingGrid (tian/mi/none).

## Layout

Desktop: collapsible left rail (grouped navigation) + content column (max 1100px).
Mobile (<768px): top bar + bottom sheet navigation; all touch targets ≥ 44px.
Keyboard: every action reachable; flashcards use 1–4 for ratings, Space to reveal.

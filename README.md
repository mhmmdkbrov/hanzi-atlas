# Hanzi Atlas · 汉字图谱

A free, open-source, **local-first** Mandarin Chinese learning app. Characters,
handwriting, spaced repetition, tones, listening, reading and real-world phrase search,
in one place, around **one learner model**.

- **No account, no server, no tracking, no AI.** Everything runs in your browser and
  your progress stays on your device.
- **Skill-specific memory.** Recognition, meaning recall, pinyin, tones, listening and
  handwriting each get their own FSRS schedule. Recognising 休 does not mark it as
  writable.
- **Honest data.** Every dataset is openly licensed and listed. Gaps are shown as gaps.
  Mnemonics are labelled as mnemonics, and machine pinyin is labelled as automatic.

> **Live demo:** _not deployed yet._ Pushing to `main` on GitHub deploys automatically
> through `.github/workflows/pages.yml` (enable Pages → “GitHub Actions” in the repository
> settings).

![Dashboard — Porcelain Light](docs/screenshots/dashboard-porcelain.png)

| Imperial Ink — Character Lab | Midnight Dynasty — Vocabulary |
|---|---|
| ![Character Lab](docs/screenshots/character-lab-ink.png) | ![Vocabulary](docs/screenshots/vocabulary-midnight.png) |
| **Midnight Dynasty — Writing Studio** | **Imperial Ink — Learning Path** |
| ![Writing Studio](docs/screenshots/writing-studio-midnight.png) | ![Learning Path](docs/screenshots/learning-path-ink.png) |

## Features

| Area | What you get |
|---|---|
| **Today** | A dashboard and a daily plan for 15–120 minutes, built from your due reviews, recent mistakes, daily goal and measured pace. Also shows streak, skill strength, weak characters, items at risk of forgetting, and a 14-day forecast. |
| **Learning Path** | Lessons that introduce characters before the words that use them: introduction, components, stroke order, tracing, then checks for meaning, pinyin, listening and recall, writing from memory, and an example sentence. Stages you have already shown you know are skipped. |
| **Review Center** | FSRS reviews across all skills, lowest recall probability first, with Again/Hard/Good/Easy and interval previews. Includes a forecast, a leech drill and review history. |
| **Character Lab** | Components and structure, radical, labelled reference etymology, a mnemonic builder, stroke animation, words containing the character, example sentences, look-alikes, homophones, notes and per-skill mastery. |
| **Writing Studio** | Hanzi Writer quizzes: watch, trace, guided, from memory, audio dictation and meaning dictation. Tian zi ge and mi zi ge grids, stroke-by-stroke mistake feedback, and look-alike comparison. Works with touch, mouse or stylus. |
| **Vocabulary Explorer** | 3,454 word records. Search by 汉字, traditional characters, pinyin (`nǐhǎo`, `ni3hao3`, `nihao`, `xi'an`), English or stroke count. |
| **Sound** | Pinyin chart, spelling drill, minimal-pair contrasts, tone contours, sandhi rules, tone and tone-pair identification, recording for self-comparison. |
| **Language** | Listening Lab (comprehension, dictation, missing word), Reading Room (graded real sentences with your known-word coverage), Sentence Builder (rebuild real sentences), Speaking Lab (shadowing and everyday questions). |
| **Cinema Mode** | Import Chinese SRT, VTT or ASS subtitles and your own video files. Search by hanzi or pinyin, jump to the scene, loop A–B, change speed and save lines. Also links out to YouGlish. |
| **Repair** | A Mistake Notebook that classifies every error into nine types with repair sessions, and a Confusion Lab for look-alike characters (土/士, 未/末, 日/目, 人/入, 大/太…). |
| **Assess** | Timed original HSK practice tests, three games built only from words you have studied, and analytics including true retention per skill. |
| **Themes** | Porcelain Light, Midnight Dynasty and Imperial Ink. Reduced-motion support. |

See [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) for exactly what is complete,
partial or not built yet.

## Run it locally

Requirements: [Node.js](https://nodejs.org) 24 or newer.

```bash
git clone <this repository>
cd hanzi-atlas
npm install
npm run dev
```

Open the printed address (usually http://localhost:5173). For a production build:

```bash
npm run build      # outputs dist/, a static site you can host anywhere
npm run preview
```

Install it as an app from your browser’s “Install” menu to use it offline.

## Your data

- Progress is stored in your browser’s IndexedDB. Clearing site data deletes it.
- **Settings → Backup & restore** exports and imports a JSON file. Back up regularly.
- Nothing is sent anywhere. The optional speech-to-text in Speaking Lab is off by default. In
  Chrome and Edge it uses the browser vendor’s online service, and the app warns you about this.

## Curricula

| Curriculum | Levels | Status | Source |
|---|---|---|---|
| HSK 2.0 (legacy exam) | 1–3 | near-complete: 599 of 600 official entries | clem109/hsk-vocabulary |
| HSK 2021 Proficiency Standard (GF 0025—2021) | 1–4 | **verified counts**: 500 / 1272 / 2245 / 3245 | ivankra/hsk30 |
| New HSK Examination Syllabus (Nov 2025) | 1–4 | **unverified**: community transcription, slightly below official counts | complete-hsk-vocabulary |

Switching curricula keeps all progress, because progress belongs to words and
characters, not to lists.

## Architecture

Static single-page app: Vite, React 19, TypeScript (strict), Tailwind CSS 4, Dexie
(IndexedDB), ts-fsrs, Hanzi Writer and pinyin-pro, with a Workbox service worker.
Hash routing means it runs on GitHub Pages without server rewrites. Each module is
lazy-loaded, and datasets are fetched only when needed.

Measured production build: **145 KB gzip initial JS** and 88 KB gzip CSS (mostly font
range declarations). Words (212 KB gzip), characters (79 KB), sentences (504 KB) and
per-character stroke files load on demand.

Details: [ARCHITECTURE.md](ARCHITECTURE.md) · [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) ·
[PROJECT_CONTEXT.md](PROJECT_CONTEXT.md)

## Dataset attribution

- **CC-CEDICT** definitions, © MDBG and contributors, CC BY-SA 4.0
- **Make Me a Hanzi** by Shaunak Kishore: character data LGPL-3.0+; stroke data
  (via **hanzi-writer-data**) under the Arphic Public License
- **Tatoeba** sentences, CC BY 2.0 FR, linked to each sentence’s page
- HSK lists: **clem109/hsk-vocabulary**, **ivankra/hsk30** and
  **drkameleon/complete-hsk-vocabulary** (MIT)

Full details and obligations: [DATA_SOURCES.md](DATA_SOURCES.md) and
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). The MIT licence covers the code only.

## Offline

After the first visit the app shell is cached. Every dataset, stroke file and font
slice you open is cached too, so later visits work without a network connection. An
automated browser test checks this.

## Known limitations

- **Audio is browser speech synthesis.** It needs a Mandarin voice installed on your
  system (Settings → Audio explains how). No native-speaker recordings are bundled yet.
- **No pronunciation or tone scoring.** No validated engine exists that runs free in
  the browser, so the app does not pretend to score you.
- **Handwriting grading** checks stroke shape, order and direction (Hanzi Writer). It
  does not judge how nice the writing looks.
- **Not yet available:** grammar lessons, dialogues, graded stories, picture
  description, Azerbaijani glosses and official-format exam sections. These need
  reviewed or licensed content.
- **The New HSK 2025 list is unverified.** It has not been checked against the official
  PDF yet.
- The vocabulary covers the supported HSK lists, not a full dictionary.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Data corrections with an authoritative source
are especially welcome. Use the “Data error” issue template.

## Roadmap

1. Verify the New HSK 2025 lists against the official syllabus PDF.
2. Original, reviewed grammar lessons and dialogues for HSK 1–3.
3. Optional download of Tatoeba sentence audio that carries explicit licences.
4. Picture-description scenes from an openly licensed or original illustration set.
5. More games (Stroke Puzzle, Radical Puzzle, Tone Challenge).
6. Optional full CC-CEDICT dictionary pack.
7. *Optional, future:* a pluggable provider interface for AI features, such as a local
   model for conversation practice. This would always be opt-in and never required. None is
   implemented or installed today.

## Licence

Code: MIT. Data: see above.

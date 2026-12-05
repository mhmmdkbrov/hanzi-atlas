# Implementation Plan & Checklist

Status legend: ✅ complete (implemented + tested) · 🟡 partial (works, with listed gaps) · ⛔ blocked (needs data/licence we do not have) · ⬜ not started

Last updated: 2026-12-05.

## Dependency & feature feasibility matrix

| Capability | Choice | License | Offline | Cost | Status | Limits |
|---|---|---|---|---|---|---|
| Build / SPA | Vite 8, React 19, TypeScript 6 strict | MIT / Apache-2.0 | yes | free | ✅ | TS 7 (native port) skipped for tooling compatibility |
| Styling | Tailwind CSS 4 + semantic CSS variables | MIT | yes | free | ✅ | shadcn/ui not used: small hand-written accessible primitives instead (fewer dependencies) |
| Animation | CSS transitions (+ Hanzi Writer) | — | yes | free | ✅ | `motion` evaluated and removed: not needed for the current UI |
| Routing | react-router 8, hash routing | MIT | yes | free | ✅ | Hash URLs (no server rewrites needed on GitHub Pages) |
| Persistence | Dexie 4 (IndexedDB) | Apache-2.0 | yes | free | ✅ | Browser may evict storage → persist() request + backup warnings |
| SRS | ts-fsrs 6 (FSRS-7 default model) | MIT | yes | free | ✅ | Default parameters; no per-user optimisation yet |
| Pinyin | own module + pinyin-pro 3 (sentences, subtitles) | MIT | yes | free | ✅ | Sentence/subtitle pinyin is algorithmic and labelled |
| Stroke order + handwriting | hanzi-writer 3 + hanzi-writer-data | MIT / Arphic PL | yes | free | ✅ | Measures stroke matching only, not aesthetics |
| Decomposition / etymology | Make Me a Hanzi dictionary.txt | LGPL-3.0+ | yes | free | ✅ | Etymology hints are reference data, labelled |
| Definitions | CC-CEDICT via complete-hsk-vocabulary | CC BY-SA 4.0 | yes | free | ✅ | Full CEDICT (125k entries) not bundled |
| Sentences | Tatoeba cmn–eng (8,766 kept) | CC BY 2.0 FR | yes | free | ✅ | Quality varies; filtered to simplified, ≤ 22 characters, HSK vocabulary only |
| Audio | Web Speech synthesis | browser | depends on OS voice | free | 🟡 | No voice on some systems; always labelled “synthesized” |
| Recording | MediaRecorder | browser | yes | free | ✅ | Self-comparison only, never scored |
| Speech recognition | Web Speech recognition | browser | **no** | free | 🟡 optional | Off by default, privacy warning, transcript only |
| Native audio | — | — | — | — | ⛔ | Tatoeba audio with explicit licences is a candidate opt-in download |
| New HSK 2025 syllabus | community list (complete-hsk-vocabulary `newest-*`) | MIT (source undocumented) | yes | free | 🟡 | Labelled **unverified**; counts below official |
| Azerbaijani glosses | — | — | — | — | ⛔ | No verified, openly licensed source found |
| Illustrations (picture description, image cards) | — | — | — | — | ⛔ | Needs an openly licensed or original illustration set |
| PWA / offline | vite-plugin-pwa 2 (Workbox) | MIT | yes | free | ✅ | Datasets cached on first use (offline e2e test passes) |
| Fonts | @fontsource-variable Noto Sans/Serif SC | OFL-1.1 | yes after first view | free | ✅ | 88 KB gzipped CSS of unicode-range rules; glyph slices load on demand |
| Tests | Vitest 5, fake-indexeddb, Playwright 1.65, axe-core | MIT / Apache-2.0 / MPL-2.0 | yes | free | ✅ | 45 unit/integration + 15 browser tests |

## Measured (production build, 2026-12-05)

- Initial JS: 454 KB raw / **145 KB gzip** (React, router, Dexie, shell). Each module is a separate lazy chunk (2–43 KB gzip).
- CSS: 249 KB raw / **88 KB gzip** (mostly font unicode-range declarations).
- Datasets on demand: words 212 KB gz, chars 79 KB gz, sentences 504 KB gz, stroke files ~2–5 KB each.
- Not yet measured: runtime performance on low-end phones (no device lab). Treat “optimised” as unverified there.

## Phase status

### Phase 1 — Foundation ✅
- ✅ Repo hygiene: README, LICENSE, CONTRIBUTING, NOTICES, CHANGELOG, .gitignore, issue templates, CI + Pages workflows
- ✅ Vite + React + TS strict + Tailwind, hash router, lazy routes
- ✅ Design tokens, 3 themes, theme persistence, reduced motion, contrast checked by axe (Porcelain theme in CI)
- ✅ Grouped collapsible navigation; mobile drawer
- ✅ Dexie schema, JSON backup/restore, storage warnings
- ✅ Reproducible dataset import + validation report (in-app under Settings)
- ✅ Curriculum selection (generation + levels); progress shared across curricula (tested)

### Phase 2 — Characters & vocabulary
- ✅ Character Lab (components, structure, radical, labelled etymology, mnemonic builder, stroke animation, words, sentences, look-alikes, homophones, notes, per-skill mastery)
- 🟡 Character Lab gaps: no native audio, no historical-script images, traditional form shown only when it differs in a word record
- ✅ Vocabulary Explorer (hanzi, traditional, pinyin marked/numeric/toneless/unspaced, English, stroke count, curriculum filters, virtualised list)
- 🟡 Vocabulary gaps: no synonyms/antonyms/collocations/grammar notes (no licensed source yet); radical search lives in Radical Explorer
- ✅ Writing Studio (watch/trace/guided/recall/dictation/meaning modes, tian/mi grids, speed, stroke-by-stroke feedback, reveal, retry, compare look-alikes, history, weak/due queues)
- ✅ Pinyin Trainer (chart, spelling drill, minimal-pair contrasts)
- ✅ Adaptive new-item pipeline (skips demonstrated skills; unit-tested)

### Phase 3 — Memory & adaptivity
- ✅ FSRS wrapper with skill-specific cards (recognition, recall, pinyin, tone, listening, writing)
- 🟡 Smart Flashcards: 6 card types, level/saved/difficult/custom decks, order modes. Missing: image → word, sentence-completion card type
- ✅ Review Center (due by skill, 30-day forecast, leeches, history)
- ✅ Mistake Notebook (9 classified kinds, auto-resolve on later correct recall, repair sessions) + Confusion Lab (curated + your own confusions, drill)
- ✅ Daily planner (15/30/60/90/120 min) + Dashboard

### Phase 4 — Language acquisition
- ✅ Tone Trainer (contours, sandhi, single/pair identification drills, recording)
- ✅ Listening Lab (comprehension, dictation with diff, missing-word)
- 🟡 Speaking Lab: shadowing, original daily questions with fading support, recording, optional transcript. Missing: picture description (⛔ illustrations)
- 🟡 Reading Room: graded real sentences with coverage, comprehension + cloze, page narration, save unknown words. Missing: stories / longer passages
- ✅ Sentence Builder (accepts original or corpus-attested alternative orders)
- ⬜ Grammar Lab — needs written, reviewed lessons
- ⬜ Conversation Studio — needs written dialogues

### Phase 5 — Immersion
- ✅ Cinema Mode (SRT/VTT/ASS import, local video, hanzi + pinyin search, scene list, A–B loop, speed, prev/next, save line, HSK annotations, YouGlish/Tatoeba links)
- ⛔ Licensed film/TV providers — none available for free

### Phase 6 — Assessment & refinement
- 🟡 HSK Exam Center: timed original practice (listening/reading/cloze), explanations, mistake capture, vocabulary readiness estimate. Missing: official-format sections
- 🟡 Games: Speed Recall, Character Match, Character Detective. Missing: Stroke Puzzle, Tone Challenge, Radical Puzzle, Memory Boss, Picture-to-Chinese
- ✅ Analytics (reviews/minutes per day, true retention, per-skill table, mistakes, handwriting trend)
- 🟡 Accessibility: axe checks on 6 pages in one theme; keyboard shortcuts in reviews. Not yet: screen-reader walkthrough, other themes in CI
- ⬜ Achievements / XP (deliberately deferred; streak + daily challenge exist)

# Implementation Plan & Checklist

Status legend: ✅ complete (implemented + tested) · 🟡 partial · ⛔ blocked · ⬜ not started

## Dependency & feature feasibility matrix

| Capability | Choice | License | Offline | Cost | Feasible? | Limits |
|---|---|---|---|---|---|---|
| Build / SPA | Vite 8, React 19, TypeScript 6 strict | MIT / Apache-2.0 | yes | free | ✅ | TS 7 (native port) skipped for tooling compatibility |
| Styling | Tailwind CSS 4 + CSS variables | MIT | yes | free | ✅ | |
| Routing | react-router 8 (hash routing) | MIT | yes | free | ✅ | Hash URLs on GitHub Pages |
| Persistence | Dexie 4 (IndexedDB) | Apache-2.0 | yes | free | ✅ | Browser may evict storage → `navigator.storage.persist()` + export warning |
| SRS | ts-fsrs 6 | MIT | yes | free | ✅ | |
| Pinyin | pinyin-pro 3 | MIT | yes | free | ✅ | Polyphone choice is algorithmic → labelled |
| Stroke order + handwriting | hanzi-writer 3 + hanzi-writer-data | MIT / Arphic PL | yes (data copied locally) | free | ✅ | Measures stroke matching only, not aesthetics |
| Decomposition / etymology | Make Me a Hanzi dictionary.txt | LGPL-3.0+ | yes | free | ✅ | Etymology hints are reference data, not scholarship |
| Definitions | CC-CEDICT (via complete-hsk-vocabulary) | CC BY-SA 4.0 | yes | free | ✅ | Full CEDICT requires manual download |
| Sentences | Tatoeba cmn–eng | CC BY 2.0 FR | yes | free | ✅ | Quality varies; filtered to simplified, short sentences |
| Simplified/traditional check | opencc-js (build-time only) | MIT + Apache-2.0 | yes | free | ✅ | |
| Audio | Web Speech API synthesis | browser | depends on OS voice | free | 🟡 | Voice may be missing (esp. Firefox/Linux); labelled TTS |
| Recording | MediaRecorder | browser | yes | free | ✅ | Kept in memory/IndexedDB only |
| Speech recognition | Web Speech `SpeechRecognition` | browser | **no** (Chrome sends audio to Google) | free | 🟡 optional | Off by default, privacy warning, never used for tone scoring |
| Native audio | none with suitable license bundled | — | — | — | ⛔ | Tatoeba licensed audio = possible opt-in later |
| New HSK 2025 syllabus | community list in complete-hsk-vocabulary | MIT (source unclear) | yes | free | 🟡 | Unverified, counts below official |
| Azerbaijani glosses | — | — | — | — | ⛔ | No verified open source found |
| Film scenes | user-imported SRT/VTT + local video; YouGlish links | — | yes for local | free | 🟡 | No copyrighted clips shipped |
| PWA | vite-plugin-pwa 2 (Workbox) | MIT | yes | free | ✅ | |
| Fonts | @fontsource Noto Sans/Serif SC (unicode-range slices) | OFL-1.1 | yes after first view | free | ✅ | |
| Tests | Vitest 5, fake-indexeddb, Playwright | MIT / Apache-2.0 | yes | free | ✅ | |

## Phases

### Phase 1 — Foundation
- [ ] Repo hygiene: README, LICENSE, CONTRIBUTING, NOTICES, CHANGELOG, .gitignore, issue templates, CI
- [ ] Vite + React + TS strict + Tailwind, hash router, lazy routes
- [ ] Design tokens, 3 themes, theme persistence, reduced motion
- [ ] Grouped collapsible navigation; mobile navigation
- [ ] Dexie schema (settings, skill cards, review log, mistakes, notes, bookmarks, decks, sessions)
- [ ] Backup export / import (JSON), storage persistence warning
- [ ] Dataset import scripts + validation report
- [ ] Curriculum selection (generation + levels), comparison view

### Phase 2 — Characters & vocabulary
- [ ] Character Lab page (decomposition, radical, etymology label, strokes, words, sentences, similar chars, notes, mastery)
- [ ] Vocabulary Explorer (search: hanzi, pinyin with/without tones, numeric pinyin, English, radical, stroke count; virtualised list)
- [ ] Writing Studio (demo, trace, guided, unassisted, grids, speed, measured stroke results, dictation)
- [ ] Pinyin Trainer (chart, tone-mark input, spelling drills)
- [ ] Adaptive new-character pipeline (skips stages already demonstrated)

### Phase 3 — Memory & adaptivity
- [ ] FSRS wrapper, skill-specific cards
- [ ] Smart Flashcards (card types, Again/Hard/Good/Easy, decks, limits, retention)
- [ ] Review Center (due, forecast, history, leeches)
- [ ] Mistake Notebook + Confusion Lab
- [ ] Daily planner (15/30/60/90/120 min) + Dashboard

### Phase 4 — Language acquisition
- [ ] Tone Trainer, Listening Lab, Reading Room (sentence-based graded reading), Grammar Lab, Sentence Builder, Speaking Lab

### Phase 5 — Immersion
- [ ] Cinema Mode (SRT/VTT import, local video, phrase + pinyin search, A–B loop, YouGlish link-out)

### Phase 6 — Assessment & refinement
- [ ] HSK Exam Center (original practice items, labelled), games, analytics, accessibility + e2e pass, bundle measurement

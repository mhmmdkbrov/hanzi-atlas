# Architecture

## Shape

```
 scripts/ (Node, dev-time only)          public/data/ (static, generated, committed)
 ─────────────────────────────           ───────────────────────────────────────────
 data/raw/*  ──import──►  validate ──►   curricula.json               (metadata, status, per-level counts)
                                         words.json                   (canonical vocabulary; each record
                                                                       carries its level in every curriculum)
                                         chars.json                   (character metadata + levels)
                                         strokes/<char>.json          (Hanzi Writer data, one per char)
                                         sentences.json               (graded Tatoeba sentences, compact)
                                         report.json                  (validation report)

 src/ (Vite + React SPA, hash routing, deployable to GitHub Pages)
 ├── app/            shell, router, navigation, providers
 ├── config/         app name, feature registry
 ├── design/         tokens, themes, primitives (Button, Card, Seal, Tabs…)
 ├── data/           typed loaders for public/data (lazy, cached in memory + SW)
 ├── domain/         pure logic, no React: pinyin, search, curriculum, mastery,
 │                   scheduler (ts-fsrs wrapper), planner, mistakes, confusables
 ├── db/             Dexie schema, repositories, backup/restore (JSON)
 ├── audio/          AudioProvider interface; WebSpeech provider; recorder
 └── features/<module>/   one folder per module (dashboard, characters, writing …)
```

### Rules

- `domain/` is framework-free and unit-tested. Features compose domain + db + data.
- Educational datasets are **read-only static assets**; learner data lives only in
  IndexedDB. The two never mix (backups contain learner data only).
- Every feature module is route-level code-split (`React.lazy`).
- Large datasets are fetched on demand, never on app start except the small
  `curricula.json` and, on the dashboard, `words.json` + `chars.json`.
- The build script runs on Node 24 directly (`node scripts/build-data.ts`, built-in
  type stripping) and reuses `src/domain/pinyin.ts`, so the app and the pipeline share
  one pinyin implementation.

## Learner model

Progress is keyed by **canonical item**, not by curriculum, so it survives curriculum
switches:

- `word:<simplified>|<numeric pinyin>` — a vocabulary record (one pronunciation).
- `char:<character>` — a character.

Each item has independent **skill states**, each an FSRS card:

| skill | prompt → answer | applies to |
|---|---|---|
| `recognition` | hanzi → meaning | word, char |
| `recall` | meaning → hanzi (self-graded or handwritten) | word, char |
| `pinyin` | hanzi → pinyin with tones (typed, checked) | word, char |
| `listening` | audio → hanzi/meaning | word |
| `writing` | handwriting quiz (Hanzi Writer, measured) | char |
| `tone` | hanzi → tone sequence (checked) | word |

Mastery of an item for a skill = FSRS retrievability now (0–1), shown as a band
(new / learning / fragile / solid / mastered). Recognising 休 never marks it writable.

Mistakes are stored as events `{itemId, skill, kind, detail, module, at}` with kinds:
`meaning | pinyin | tone | stroke-order | wrong-character | similar-character | grammar |
listening | recall-failure`.

## Scheduler

`ts-fsrs` v6 (MIT), FSRS-6/7 default parameters, desired retention user-adjustable
(0.80–0.97). The wrapper in `domain/scheduler.ts` is the only code that touches ts-fsrs,
so the algorithm can be swapped.

## Planner (deterministic)

Inputs: due skill cards, overdue-ness, retrievability, recent mistakes, daily new limit,
selected curriculum/levels, available minutes (15/30/60/90/120). Output: ordered blocks
(reviews → weak-skill repair → new items → writing → listening) with time estimates from
measured average seconds per card type (defaults until measured).

## Audio

`AudioProvider` interface: `available()`, `speak(text, {rate})`, `label`.
Shipped provider: Web Speech `speechSynthesis` with a `zh-CN` voice, labelled
"synthesized voice (browser)". If no Chinese voice exists, audio features show an
explanation instead of failing silently. Recording uses `MediaRecorder` and stays local.

## Offline / PWA

`vite-plugin-pwa` (Workbox): app shell precached; `public/data/**` runtime-cached
(stale-while-revalidate) so anything opened once works offline.

## Routing / deployment

Hash routing (`#/characters/休`) so GitHub Pages needs no 404 rewrite. `base` comes from
`VITE_BASE` (default `./`). GitHub Actions: test → build → deploy Pages.

## Future (roadmap only, not implemented)

Optional AI provider interface (e.g. local model for conversation practice) behind a
feature flag. Nothing AI-related is installed or stubbed today.

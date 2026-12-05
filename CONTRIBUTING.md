# Contributing

Thanks for helping make Hanzi Atlas better. A few principles guide every change:

1. **Learning outcomes over decoration.** A feature should help someone remember,
   understand or use Chinese.
2. **Never fabricate educational data.** No invented dictionary entries, curriculum
   memberships, etymologies, pronunciations or film references. If data is missing,
   show that it is missing. Mnemonics must be labelled as mnemonics.
3. **No AI, no servers, no paid services** in the core app. Everything runs in the
   browser and works offline.
4. **Respect dataset licenses.** Check the license before importing anything and add it
   to `DATA_SOURCES.md` and `THIRD_PARTY_NOTICES.md`.

## Getting started

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit + integration tests (Vitest)
npm run test:e2e     # browser tests (Playwright; run `npx playwright install chromium` once)
npm run typecheck
```

## Regenerating datasets

The processed data in `public/data/` is committed, so this is only needed when
changing the import pipeline or updating sources:

```bash
npm run data:fetch   # downloads raw sources into data/raw/ (git-ignored) and records commits
npm run data:build   # writes public/data/ and public/data/report.json
```

Review `public/data/report.json` in your pull request: counts per level, missing
definitions, missing stroke data.

## Code layout

- `src/domain/` — pure logic (pinyin, search, scheduling wrapper, planner…). Unit-test it.
- `src/db/` — IndexedDB schema and repositories (Dexie).
- `src/features/<module>/` — one folder per page.
- `src/design/` — design tokens and shared components; use semantic colour tokens only.

## Pull requests

- Keep changes focused; include tests for logic changes.
- `npm run typecheck && npm test && npm run test:e2e` should pass.
- Update `IMPLEMENTATION_PLAN.md` status and `CHANGELOG.md`.
- Contributions of curated content (confusable-character notes, grammar lessons,
  dialogues) are very welcome — cite sources where applicable and keep it original.

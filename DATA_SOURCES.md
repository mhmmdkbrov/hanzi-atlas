# Data Sources

All datasets are transformed by reproducible scripts in `scripts/` from files in
`data/raw/` (git-ignored) into `public/data/` (committed). Run `npm run data:fetch` then
`npm run data:build`. Each build writes `public/data/report.json` (validation report,
shown in-app under Settings → Data).

Software license (MIT, this repo) does **not** cover these datasets; each keeps its own
license, listed below and in `THIRD_PARTY_NOTICES.md`.

| Dataset | Used for | Source | License | Notes |
|---|---|---|---|---|
| clem109/hsk-vocabulary | Curriculum A (HSK 2.0 L1–3) | https://github.com/clem109/hsk-vocabulary | MIT | 150/150/299 records; official total 600 → 1 record short (unresolved, reported). |
| ivankra/hsk30 | Curriculum B (HSK 2021 standard L1–4), character list | https://github.com/ivankra/hsk30 | MIT (data "largely derived" from the 2021 MoE standard; may be public domain under PRC law) | 500/772/973/1000 — matches official cumulative 500/1272/2245/3245. |
| drkameleon/complete-hsk-vocabulary | Curriculum C (New HSK syllabus 2025, `newest-*`), meanings, traditional forms, POS, frequency | https://github.com/drkameleon/complete-hsk-vocabulary | MIT (repo); meanings derived from CC-CEDICT → **CC BY-SA 4.0** | `newest-*` added 2026-02-10 by contributor, source undocumented; counts below official → **unverified**. |
| CC-CEDICT | Definitions (via the above; optional full dictionary) | https://www.mdbg.net/chinese/dictionary?page=cc-cedict | **CC BY-SA 4.0** | MDBG forbids scripted download; the full file is an optional manual download (`data/raw/cedict_ts.u8`). |
| Make Me a Hanzi `dictionary.txt` | Character definitions, decomposition (IDS), radical, etymology hints | https://github.com/skishore/makemeahanzi | **LGPL-3.0-or-later** | Etymology here is from Unihan/CJKlib-derived data; shown as "reference etymology", not as verified scholarship. |
| hanzi-writer-data (from Make Me a Hanzi `graphics.txt`) | Stroke order / handwriting | https://github.com/chanind/hanzi-writer-data | **Arphic Public License** | Copied per character into `public/data/strokes/`. |
| Tatoeba | Example sentences + English translations | https://tatoeba.org/en/downloads | **CC BY 2.0 FR** (per sentence author) | Sentence IDs kept for attribution; audio only reused if a license is set. |
| pinyin-pro (library) | Pinyin for sentences (machine-generated, labelled) | https://github.com/zh-lx/pinyin-pro | MIT | Sentence pinyin is algorithmic and marked "auto pinyin". |

## Policies

- **No fabrication.** If a word has no meaning, it is shown as "definition missing".
  Mnemonics shipped with the app are clearly labelled "mnemonic (invented)"; learner
  notes are labelled as personal.
- **Curriculum status** in `curricula/index.json`: `verified` (counts match official
  totals), `near-complete` (small documented deviation), `unverified` (source unknown or
  counts deviate). Only `verified` lists are labelled complete in the UI.
- **Share-alike.** `public/data/words.json` contains CC-CEDICT-derived text and is
  distributed under CC BY-SA 4.0. `public/data/chars.json` is LGPL-3.0-or-later.
  `public/data/strokes/` is Arphic PL. `public/data/sentences/` is CC BY 2.0 FR.
- **Azerbaijani translations:** no verified, openly licensed source found yet → not shipped.
- **Native-speaker audio:** none shipped. Tatoeba audio with explicit licenses is a
  candidate for a future, opt-in download.

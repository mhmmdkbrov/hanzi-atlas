# Project Context — Hanzi Atlas (汉字图谱)

## What this is

An open-source, local-first Mandarin Chinese learning web app. It runs entirely in the
browser, is deployable as static files (GitHub Pages), and stores all learner data on
the learner's own device (IndexedDB). No accounts, no servers, no API keys, no AI.

The app name is configurable in `src/config/app.ts`.

## Why

Most Chinese learning tools are strong at one thing (handwriting, SRS, dictionary,
graded reading, video context) and weak at combining them around *one* learner model.
Hanzi Atlas tracks each skill (recognition, meaning recall, pinyin recall, writing,
listening, tone) separately per word and per character, schedules each skill with FSRS,
and builds daily sessions from that data.

## Binding constraints (from the project brief, §28–29 supersede earlier sections)

- Zero cost, zero mandatory services. Static build only; works offline after first load.
- No AI, no LLMs, no Whisper, no Ollama, no backend, no Docker, no Python required.
- Deterministic personalization only (FSRS, mastery, mistake analysis, rule-based selection).
  Never marketed as AI.
- Never fabricate dictionary entries, curriculum membership, etymology, audio or video.
  Missing data is reported as missing.
- Software license and dataset licenses are evaluated separately (see `DATA_SOURCES.md`,
  `THIRD_PARTY_NOTICES.md`).
- Browser speech (Web Speech API) is optional and always labelled as synthesized audio.
  Speech recognition, if used, is never presented as tone/pronunciation assessment.

## Environment the project was started in

- Windows 11, Node 24, npm 11, Git. Empty folder at start (greenfield).
- Development machine is mid-range; the app must also run on ordinary laptops and phones.

## Key facts established during research (2026-12-05)

- HSK 2.0 (legacy) levels 1–3: source `clem109/hsk-vocabulary` (MIT) has 150 / 150 / 299
  records → 599 cumulative vs the official 600. Distinct pronunciations of one headword
  (得, 还, 长, 只) are separate records.
- HSK 2021 standard (GF0025-2021) levels 1–4: `ivankra/hsk30` (MIT) has 500 / 772 / 973 /
  1000 records → 500 / 1272 / 2245 / 3245 cumulative, matching the official standard.
- New HSK exam syllabus (CLEC, Nov 2025; first regular exam 2026-12-13): official
  vocabulary is published as PDF only. The only machine-readable copy found is a
  community contribution in `drkameleon/complete-hsk-vocabulary` (`newest-*` tags,
  added 2026-02-10, no source documented) with 294 / 197 / 487 / 972 records
  (cumulative 294 / 491 / 978 / 1950 vs official 300 / 500 / 1000 / 2000). It is shipped
  with status **unverified / incomplete**. Learners can replace it with their own CSV.
- CC-CEDICT's download page forbids scripted access, so the full dictionary is an
  optional manual download consumed by the import script; definitions shipped by default
  come from CC-CEDICT via `complete-hsk-vocabulary` (CC BY-SA 4.0 obligations apply).

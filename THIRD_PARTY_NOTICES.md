# Third-Party Notices

Hanzi Atlas source code is MIT-licensed (see `LICENSE`). It bundles or derives data
from the following works, which keep their own licenses. Software licenses and
dataset licenses are listed separately on purpose.

## Datasets (shipped in `public/data/`)

| Path | Derived from | License | Obligations |
|---|---|---|---|
| `public/data/words.json` | CC-CEDICT definitions via [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary) (MIT); HSK lists from [clem109/hsk-vocabulary](https://github.com/clem109/hsk-vocabulary) (MIT) and [ivankra/hsk30](https://github.com/ivankra/hsk30) (MIT) | **CC BY-SA 4.0** (because of the CC-CEDICT text), list structure MIT | Attribute CC-CEDICT (https://cc-cedict.org, MDBG). Modified versions of this file must be shared under CC BY-SA 4.0. |
| `public/data/chars.json` | [Make Me a Hanzi](https://github.com/skishore/makemeahanzi) `dictionary.txt` (Unihan, CJKlib); HSK 2021 character list from ivankra/hsk30 | **LGPL-3.0-or-later** | License text: `licenses/MAKE-ME-A-HANZI-dictionary-LGPL-3.0-and-Unihan.txt` (includes the Unicode/Unihan notice). |
| `public/data/strokes/*.json` | [hanzi-writer-data](https://github.com/chanind/hanzi-writer-data), from Make Me a Hanzi `graphics.txt` (Arphic PL KaitiM GB, Arphic PL UKai) | **Arphic Public License** | License text: `licenses/ARPHIC-PUBLIC-LICENSE.txt` (also shipped as `public/data/strokes/ARPHICPL.TXT`). |
| `public/data/sentences.json` | [Tatoeba](https://tatoeba.org) Mandarin sentences and English translations | **CC BY 2.0 FR** | Each sentence keeps its Tatoeba id and links to `https://tatoeba.org/sentences/show/<id>`, where authors are credited. |
| `public/data/curricula.json`, `report.json` | Generated metadata | MIT | — |
| `src/domain/syllables.generated.ts` | Syllables observed in the above data | MIT | — |

Sentence pinyin is generated with pinyin-pro and dictionary pronunciations; it is
labelled as automatic in the app.

## Software dependencies (runtime)

| Package | License |
|---|---|
| react, react-dom, react-router | MIT |
| dexie, dexie-react-hooks | Apache-2.0 |
| hanzi-writer | MIT |
| ts-fsrs | MIT |
| pinyin-pro | MIT |
| @tanstack/react-virtual | MIT |
| lucide-react | ISC |
| @fontsource/noto-sans-sc, @fontsource/noto-serif-sc (Noto fonts) | SIL Open Font License 1.1 |
| workbox (via vite-plugin-pwa) | MIT |

Development-only tools (not shipped): Vite, TypeScript (Apache-2.0), Tailwind CSS,
Vitest, Playwright (Apache-2.0), @axe-core/playwright (MPL-2.0), opencc-js
(MIT/Apache-2.0), unbzip2-stream (MIT), fake-indexeddb (Apache-2.0).

## Not bundled

- **Native-speaker audio** — none bundled. All audio is browser speech synthesis.
- **Film or TV clips / subtitles** — none bundled. Cinema Mode works only on files the
  learner imports locally.
- **Full CC-CEDICT** — optional; must be downloaded manually from MDBG (their page
  forbids scripted downloads).

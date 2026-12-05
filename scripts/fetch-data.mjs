#!/usr/bin/env node
/**
 * Downloads the raw, openly licensed datasets into data/raw/ (git-ignored) and
 * records exact source versions in data/raw/manifest.json.
 *
 * Learners never need to run this: the processed output in public/data/ is committed.
 *
 * CC-CEDICT is NOT downloaded here: MDBG's download page forbids scripted access.
 * The default build uses CC-CEDICT definitions already embedded in
 * drkameleon/complete-hsk-vocabulary.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import { createWriteStream } from 'node:fs'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const raw = join(root, 'data', 'raw')

/** [repo, branch, [[remotePath, localPath relative to data/raw]]] */
const GH = [
  [
    'drkameleon/complete-hsk-vocabulary',
    'main',
    [
      ['complete.json', 'complete-hsk.json'],
      ['LICENSE', 'complete-hsk-LICENSE'],
      ['README.md', 'complete-hsk-README.md'],
    ],
  ],
  [
    'ivankra/hsk30',
    'master',
    [
      ['hsk30.csv', 'hsk30.csv'],
      ['hsk30-chars.csv', 'hsk30-chars.csv'],
      ['README.md', 'hsk30-README.md'],
    ],
  ],
  [
    'skishore/makemeahanzi',
    'master',
    [
      ['dictionary.txt', 'mmah-dictionary.txt'],
      ['COPYING', 'mmah-COPYING'],
    ],
  ],
  [
    'clem109/hsk-vocabulary',
    'master',
    [
      ['hsk-vocab-json/hsk-level-1.json', 'clem109/hsk-level-1.json'],
      ['hsk-vocab-json/hsk-level-2.json', 'clem109/hsk-level-2.json'],
      ['hsk-vocab-json/hsk-level-3.json', 'clem109/hsk-level-3.json'],
      ['LICENSE', 'clem109/LICENSE'],
    ],
  ],
]

const TATOEBA = [
  'https://downloads.tatoeba.org/exports/per_language/cmn/cmn_sentences.tsv.bz2',
  'https://downloads.tatoeba.org/exports/per_language/cmn/cmn-eng_links.tsv.bz2',
  'https://downloads.tatoeba.org/exports/per_language/eng/eng_sentences.tsv.bz2',
]

const UA = { 'user-agent': 'hanzi-atlas-data-fetch' }

async function download(url, dest) {
  await mkdir(dirname(dest), { recursive: true })
  const res = await fetch(url, { headers: UA })
  if (!res.ok || !res.body) throw new Error(`${res.status} ${url}`)
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest))
  console.log('✓', url)
}

async function headSha(repo, branch) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/commits/${branch}`, { headers: UA })
    if (!res.ok) return null
    const j = await res.json()
    return { sha: j.sha, date: j.commit?.committer?.date ?? null }
  } catch {
    return null
  }
}

const manifest = { fetchedAt: new Date().toISOString(), sources: [] }

for (const [repo, branch, files] of GH) {
  const ver = await headSha(repo, branch)
  const ref = ver?.sha ?? branch
  for (const [remote, local] of files) {
    await download(`https://raw.githubusercontent.com/${repo}/${ref}/${remote}`, join(raw, local))
  }
  manifest.sources.push({ repo, branch, commit: ver?.sha ?? null, commitDate: ver?.date ?? null })
}

for (const url of TATOEBA) {
  await download(url, join(raw, 'tatoeba', url.split('/').pop()))
}
manifest.sources.push({ repo: 'tatoeba', urls: TATOEBA, note: 'weekly export; date = fetchedAt' })

await writeFile(join(raw, 'manifest.json'), JSON.stringify(manifest, null, 2))
console.log('Wrote data/raw/manifest.json')

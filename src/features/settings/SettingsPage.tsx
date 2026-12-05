import { Suspense, use, useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { APP } from '@/config/app'
import { listZhVoices, getPreferredVoice, setPreferredVoice, audio } from '@/audio/speech'
import { loadReport } from '@/data/load'
import { db, type Skill, type ThemeId } from '@/db/db'
import { backupFileName, BackupError, clearAllData, exportBackup, markBackedUp, restoreBackup, validateBackup } from '@/db/backup'
import { updateSettings, useSettings } from '@/db/settings'
import { Button, Card, cx, Notice, PageHeader, SectionTitle, Spinner, Tag, Toggle } from '@/design/ui'
import { CurriculumPicker } from './CurriculumPicker'

const THEMES: { id: ThemeId; name: string; zh: string; desc: string; swatch: string[] }[] = [
  { id: 'porcelain', name: 'Porcelain Light', zh: '青瓷', desc: 'Ivory paper, ink type, muted cinnabar.', swatch: ['#F7F3EA', '#1B1A17', '#A8362A'] },
  { id: 'midnight', name: 'Midnight Dynasty', zh: '夜朝', desc: 'Charcoal, jade, restrained antique gold.', swatch: ['#141619', '#ECE7DC', '#7FB39C'] },
  { id: 'ink', name: 'Imperial Ink', zh: '水墨', desc: 'Rice paper, ink wash, seal red, mountains.', swatch: ['#ECE5D3', '#191714', '#B23A2B'] },
]

const SKILLS: { id: Skill; label: string }[] = [
  { id: 'recognition', label: 'Recognition (hanzi → meaning)' },
  { id: 'recall', label: 'Recall (meaning → hanzi)' },
  { id: 'pinyin', label: 'Pinyin recall (typed, checked)' },
  { id: 'tone', label: 'Tones (checked)' },
  { id: 'listening', label: 'Listening (needs a Mandarin voice)' },
  { id: 'writing', label: 'Handwriting (stroke-checked)' },
]

export default function SettingsPage() {
  const s = useSettings()
  useEffect(() => {
    if (location.hash.includes('#backup')) document.getElementById('backup')?.scrollIntoView()
  }, [])
  return (
    <>
      <PageHeader title="Settings" zh="设置" lead="Everything is stored in this browser only." />
      <div className="grid gap-12 lg:grid-cols-2">
        <section aria-labelledby="theme-h">
          <SectionTitle>
            <span id="theme-h">Theme</span>
          </SectionTitle>
          <div className="grid gap-2">
            {THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={s.theme === t.id}
                onClick={() => void updateSettings({ theme: t.id })}
                className={cx('flex items-center gap-4 rounded-xs border bg-surface p-3 text-left', s.theme === t.id ? 'border-ink' : 'border-line hover:border-ink-3')}
              >
                <span className="flex overflow-hidden rounded-xs border border-line" aria-hidden>
                  {t.swatch.map((c) => (
                    <span key={c} className="h-8 w-5" style={{ background: c }} />
                  ))}
                </span>
                <span>
                  <span className="font-medium text-ink">
                    {t.name} <span className="hanzi text-ink-3">{t.zh}</span>
                  </span>
                  <span className="block text-xs text-ink-3">{t.desc}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mt-6 space-y-1">
            <Toggle checked={s.toneColors} onChange={(v) => void updateSettings({ toneColors: v })} label="Tone colours" hint="Colour hanzi and pinyin by tone (always with marks too)." />
            <Toggle checked={s.showPinyin} onChange={(v) => void updateSettings({ showPinyin: v })} label="Show pinyin above sentences by default" />
          </div>
        </section>

        <section aria-labelledby="cur-h">
          <SectionTitle>
            <span id="cur-h">Curriculum</span>
          </SectionTitle>
          <CurriculumPicker />
        </section>

        <section aria-labelledby="goal-h">
          <SectionTitle>
            <span id="goal-h">Daily goals & memory</span>
          </SectionTitle>
          <div className="space-y-5">
            <NumberRow label="New words per day" value={s.dailyNew} min={0} max={50} onChange={(v) => void updateSettings({ dailyNew: v })} />
            <NumberRow label="Maximum reviews per session" value={s.dailyReviewLimit} min={20} max={1000} step={10} onChange={(v) => void updateSettings({ dailyReviewLimit: v })} />
            <div>
              <label className="flex items-baseline justify-between text-sm text-ink" htmlFor="ret">
                Target retention <span className="text-ink-3 tabular-nums">{Math.round(s.retention * 100)}%</span>
              </label>
              <input id="ret" type="range" min={0.8} max={0.97} step={0.01} value={s.retention} onChange={(e) => void updateSettings({ retention: Number(e.target.value) })} className="mt-2 w-full accent-[var(--accent)]" />
              <p className="mt-1 text-xs text-ink-3">Higher retention means more frequent reviews. 90% is the FSRS default and a good balance.</p>
            </div>
            <div>
              <p className="mb-2 text-sm text-ink">Skills to train for new items</p>
              {SKILLS.map((sk) => (
                <Toggle
                  key={sk.id}
                  checked={s.skills.includes(sk.id)}
                  onChange={(on) => {
                    const next = on ? [...s.skills, sk.id] : s.skills.filter((x) => x !== sk.id)
                    if (next.length) void updateSettings({ skills: next })
                  }}
                  label={sk.label}
                />
              ))}
            </div>
          </div>
        </section>

        <AudioSettings />

        <BackupSection />

        <section aria-labelledby="data-h" className="lg:col-span-2">
          <SectionTitle>
            <span id="data-h">Data sources & validation report</span>
          </SectionTitle>
          <Suspense fallback={<Spinner />}>
            <DataReportView />
          </Suspense>
        </section>

        <section aria-labelledby="about-h" className="lg:col-span-2">
          <SectionTitle>
            <span id="about-h">About</span>
          </SectionTitle>
          <p className="text-sm text-ink-2">
            {APP.name} {APP.version} — open-source (MIT) software. No accounts, no analytics, no network requests except loading the app and its datasets. No artificial intelligence is
            used: scheduling is FSRS, personalisation is rule-based. Dataset licences differ from the software licence; see THIRD_PARTY_NOTICES.md.
          </p>
        </section>
      </div>
    </>
  )
}

function NumberRow({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center justify-between gap-4 text-sm text-ink">
      {label}
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const v = Math.min(max, Math.max(min, Number(e.target.value) || 0))
          onChange(v)
        }}
        className="h-9 w-24 rounded-xs border border-line bg-surface px-2 text-right tabular-nums"
      />
    </label>
  )
}

function AudioSettings() {
  const s = useSettings()
  const [voices, setVoices] = useState<SpeechSynthesisVoice[] | null>(null)
  const [pref, setPref] = useState(getPreferredVoice() ?? '')
  useEffect(() => {
    void listZhVoices().then(setVoices)
  }, [])
  return (
    <section aria-labelledby="audio-h">
      <SectionTitle>
        <span id="audio-h">Audio</span>
      </SectionTitle>
      {voices === null ? (
        <Spinner label="Looking for Mandarin voices" />
      ) : voices.length === 0 ? (
        <Notice tone="warn">
          No Mandarin (zh-CN) voice is available in this browser, so audio buttons are disabled. On Windows add the Chinese (Simplified) speech pack in Settings → Time & language →
          Speech; on macOS add a Chinese voice under Accessibility → Spoken content; on Android/iOS install a Chinese TTS voice. Then reload.
        </Notice>
      ) : (
        <div className="space-y-4">
          <label className="block text-sm text-ink">
            Voice
            <select
              value={pref}
              onChange={(e) => {
                setPref(e.target.value)
                setPreferredVoice(e.target.value)
              }}
              className="mt-1 block h-10 w-full rounded-xs border border-line bg-surface px-2"
            >
              <option value="">Default</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang}){v.localService ? '' : ' · online'}
                </option>
              ))}
            </select>
          </label>
          <div>
            <label className="flex items-baseline justify-between text-sm text-ink" htmlFor="rate">
              Speech rate <span className="text-ink-3 tabular-nums">{s.speechRate.toFixed(2)}×</span>
            </label>
            <input id="rate" type="range" min={0.5} max={1.2} step={0.05} value={s.speechRate} onChange={(e) => void updateSettings({ speechRate: Number(e.target.value) })} className="mt-2 w-full accent-[var(--accent)]" />
          </div>
          <Button size="sm" onClick={() => void audio.speak('你好，欢迎学习中文。', { rate: s.speechRate })}>
            Test voice
          </Button>
        </div>
      )}
      <p className="mt-3 text-xs text-ink-3">
        All audio is synthesized by your browser or operating system and labelled as such. Voices marked “online” may send text to a speech service run by your browser vendor. No
        native-speaker recordings are bundled yet. Speech synthesis is not a pronunciation authority.
      </p>
    </section>
  )
}

function BackupSection() {
  const s = useSettings()
  const file = useRef<HTMLInputElement>(null)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)
  const [persisted, setPersisted] = useState<boolean | null>(null)
  const counts = useLiveQuery(async () => ({ cards: await db.cards.count(), reviews: await db.reviews.count(), notes: await db.notes.count() }), [])
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setPersisted)
  }, [])

  return (
    <section aria-labelledby="backup-h" id="backup">
      <SectionTitle>
        <span id="backup-h">Backup & restore</span>
      </SectionTitle>
      <Notice tone="warn">
        Your learning data is stored only in this browser (IndexedDB). Clearing site data, using private windows, or some browser clean-up tools will delete it. Export a backup file
        regularly and keep it somewhere safe.
      </Notice>
      <p className="mt-3 text-sm text-ink-2">
        {counts ? `${counts.cards} skill cards · ${counts.reviews} reviews · ${counts.notes} notes.` : ''} Last backup:{' '}
        {s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleString() : 'never'}.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button
          variant="primary"
          onClick={async () => {
            const data = await exportBackup()
            const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
            const a = document.createElement('a')
            a.href = URL.createObjectURL(blob)
            a.download = backupFileName()
            a.click()
            URL.revokeObjectURL(a.href)
            await markBackedUp()
            setMsg({ tone: 'ok', text: 'Backup downloaded.' })
          }}
        >
          Export backup (JSON)
        </Button>
        <Button onClick={() => file.current?.click()}>Restore from file…</Button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            try {
              const parsed = validateBackup(JSON.parse(await f.text()))
              const n = Object.values(parsed.tables).reduce((sum, t) => sum + t.length, 0)
              if (!confirm(`Replace ALL current learning data with this backup from ${new Date(parsed.exportedAt).toLocaleString()} (${n} rows)? This cannot be undone.`)) return
              const r = await restoreBackup(parsed)
              setMsg({ tone: 'ok', text: `Restored ${r.rows} rows.` })
            } catch (err) {
              setMsg({ tone: 'err', text: err instanceof BackupError || err instanceof SyntaxError ? `Could not restore: ${err.message}` : 'Could not restore this file.' })
            }
          }}
        />
        {persisted === false && (
          <Button
            variant="quiet"
            onClick={async () => {
              const ok = await navigator.storage.persist()
              setPersisted(ok)
              setMsg({ tone: ok ? 'ok' : 'err', text: ok ? 'The browser will keep this data unless you clear it yourself.' : 'The browser declined persistent storage. Keep exporting backups.' })
            }}
          >
            Ask browser to keep data
          </Button>
        )}
      </div>
      {persisted && <p className="mt-2 text-xs text-jade">Persistent storage granted.</p>}
      {msg && (
        <p role="status" className={cx('mt-3 text-sm', msg.tone === 'ok' ? 'text-jade' : 'text-cinnabar')}>
          {msg.text}
        </p>
      )}
      <details className="mt-6">
        <summary className="cursor-pointer text-sm text-ink-3">Danger zone</summary>
        <Button
          variant="danger"
          size="sm"
          className="mt-3"
          onClick={async () => {
            if (confirm('Delete ALL learning data in this browser? Export a backup first. This cannot be undone.')) {
              await clearAllData()
              setMsg({ tone: 'ok', text: 'All learning data deleted.' })
            }
          }}
        >
          Delete all learning data
        </Button>
      </details>
    </section>
  )
}

function DataReportView() {
  const r = use(loadReport())
  const rows: [string, string, string, string][] = [
    ['HSK 2.0 levels 1–3', 'clem109/hsk-vocabulary', 'MIT', 'https://github.com/clem109/hsk-vocabulary'],
    ['HSK 2021 standard L1–4, character list', 'ivankra/hsk30', 'MIT', 'https://github.com/ivankra/hsk30'],
    ['New HSK 2025 L1–4, meanings, POS', 'drkameleon/complete-hsk-vocabulary', 'MIT; meanings CC BY-SA 4.0', 'https://github.com/drkameleon/complete-hsk-vocabulary'],
    ['Definitions', 'CC-CEDICT', 'CC BY-SA 4.0', 'https://www.mdbg.net/chinese/dictionary?page=cc-cedict'],
    ['Character decomposition, etymology hints', 'Make Me a Hanzi (dictionary.txt)', 'LGPL-3.0+', 'https://github.com/skishore/makemeahanzi'],
    ['Stroke order data', 'hanzi-writer-data (from Make Me a Hanzi)', 'Arphic Public License', 'https://github.com/chanind/hanzi-writer-data'],
    ['Example sentences', 'Tatoeba', 'CC BY 2.0 FR', 'https://tatoeba.org'],
    ['Sentence pinyin (fallback)', 'pinyin-pro (algorithmic)', 'MIT', 'https://github.com/zh-lx/pinyin-pro'],
  ]
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-ink-3">
            <tr>
              <th className="py-2 font-medium">Used for</th>
              <th className="py-2 font-medium">Source</th>
              <th className="py-2 font-medium">Licence</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map(([use, name, lic, url]) => (
              <tr key={name}>
                <td className="py-2 pr-3 text-ink-2">{use}</td>
                <td className="py-2 pr-3">
                  <a href={url} target="_blank" rel="noreferrer noopener" className="text-accent underline">
                    {name}
                  </a>
                </td>
                <td className="py-2 text-ink-3">{lic}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Card className="p-4 text-sm">
        <p className="mb-3 text-xs text-ink-3">Validation report generated {new Date(r.generatedAt).toLocaleString()}</p>
        <ul className="space-y-2">
          {Object.entries(r.curricula).map(([id, c]) => (
            <li key={id}>
              <span className="font-medium text-ink">{id}</span>:{' '}
              {c.levels.map((l) => (
                <Tag key={l.level} tone={l.deviation === 0 ? 'jade' : 'gold'} title={`${l.records} distinct records`}>
                  L{l.level} {l.entries}/{l.official}
                </Tag>
              ))}
              {c.unmatched.length > 0 && <span className="text-xs text-cinnabar"> · {c.unmatched.length} unparsed</span>}
            </li>
          ))}
          <li>
            Words: {r.words.total} · missing definitions: {r.words.missingMeaning.length}{' '}
            {r.words.missingMeaning.length > 0 && <span className="text-xs text-ink-3">({r.words.missingMeaning.map((x) => x.split('|')[0]).join(' ')})</span>}
          </li>
          <li>Ambiguous pronunciations (2025 list): {r.words.ambiguousPronunciation.length}</li>
          <li>
            Characters: {r.chars.total} · missing stroke data: {r.chars.missingStrokeData.length} · missing metadata: {r.chars.missingMetadata.length}
          </li>
          <li>
            Sentences: {r.sentences.kept} kept of {r.sentences.candidates} candidates · words with sentences: {r.sentences.wordsWithSentences}, without: {r.sentences.wordsWithoutSentences}
          </li>
        </ul>
      </Card>
    </div>
  )
}

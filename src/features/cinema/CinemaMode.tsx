import { useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useSearchParams } from 'react-router'
import { ExternalLink, Upload } from 'lucide-react'
import { useDictionary } from '@/data/hooks'
import { db, type SubtitleTrackRow } from '@/db/db'
import { parseSyllableToken } from '@/domain/pinyin'
import { formatTime, parseSubtitles, searchCues, type CueMatch, type IndexedCue } from '@/domain/subtitles'
import { Button, Card, cx, EmptyState, Notice, PageHeader, SectionTitle, Segmented, Spinner, Tag } from '@/design/ui'
import { WordLink } from '@/design/chinese'

const HAN = /\p{Script=Han}/u

async function indexTracks(tracks: SubtitleTrackRow[]): Promise<IndexedCue[]> {
  // pinyin-pro is only loaded when Cinema Mode is used
  const { pinyin } = await import('pinyin-pro')
  const out: IndexedCue[] = []
  for (const t of tracks) {
    t.lines.forEach((l, idx) => {
      const han = [...l.text].filter((c) => HAN.test(c)).join('')
      const py = han ? (pinyin(han, { type: 'array', toneSandhi: false }) as string[]) : []
      const parsed = py.map((p) => parseSyllableToken(p, true))
      out.push({ ...l, trackId: t.id, idx, han, syl: parsed.map((p) => p.base), tones: parsed.map((p) => p.tone ?? 5) })
    })
  }
  return out
}

export default function CinemaMode() {
  const dict = useDictionary()
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')
  const tracks = useLiveQuery(() => db.subtitles.orderBy('addedAt').toArray(), [])
  const [index, setIndex] = useState<IndexedCue[] | null>(null)
  const [videos, setVideos] = useState<Record<string, string>>({}) // trackId → object URL (session only)
  const [active, setActive] = useState<CueMatch | null>(null)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!tracks) return
    let live = true
    void indexTracks(tracks).then((ix) => live && setIndex(ix))
    return () => {
      live = false
    }
  }, [tracks])

  const result = useMemo(() => (index && q.trim() ? searchCues(index, q) : null), [index, q])
  const matches = result?.matches ?? []

  const importFiles = async (files: FileList) => {
    setError(null)
    for (const f of [...files]) {
      if (/\.(srt|vtt|ass|ssa)$/i.test(f.name)) {
        const lines = parseSubtitles(f.name, await f.text())
        if (!lines.length) {
          setError(`${f.name}: no subtitle lines found.`)
          continue
        }
        if (!lines.some((l) => HAN.test(l.text))) setError(`${f.name}: imported, but it contains no Chinese characters.`)
        await db.subtitles.put({ id: crypto.randomUUID(), name: f.name, lines, addedAt: Date.now() })
      } else if (f.type.startsWith('video/') || f.type.startsWith('audio/')) {
        // attach to the track with the most similar base name
        const base = f.name.replace(/\.[^.]+$/, '')
        const t = tracks?.find((x) => x.name.replace(/\.[^.]+$/, '').startsWith(base) || base.startsWith(x.name.replace(/\.[^.]+$/, '').replace(/\.(zh|chs|cn|zh-cn|zh-hans)$/i, '')))
        if (!t) {
          setError(`${f.name}: import its subtitle file first, with a matching name (e.g. ${base}.srt).`)
          continue
        }
        await db.subtitles.update(t.id, { videoName: f.name })
        setVideos((v) => ({ ...v, [t.id]: URL.createObjectURL(f) }))
      } else setError(`${f.name}: unsupported file type. Use .srt, .vtt, .ass or a video file.`)
    }
  }

  if (!tracks) return <Spinner />

  return (
    <>
      <PageHeader
        title="Cinema Mode"
        zh="影院"
        lead="Find words and phrases in real dialogue. Import Chinese subtitle files (SRT, VTT, ASS) and, optionally, your own video files; search by hanzi or pinyin and jump to the moment."
        actions={
          <Button onClick={() => fileRef.current?.click()}>
            <Upload size={16} /> Import subtitles / video
          </Button>
        }
      />
      <input
        ref={fileRef}
        type="file"
        multiple
        accept=".srt,.vtt,.ass,.ssa,video/*,audio/*"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void importFiles(e.target.files)
          e.target.value = ''
        }}
      />
      {error && (
        <p role="alert" className="mb-4 text-sm text-cinnabar">
          {error}
        </p>
      )}

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setActive(null)
            setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })
          }}
          placeholder="我不知道 · ni hao · xie4xie5"
          aria-label="Search subtitles"
          className="h-12 min-w-0 flex-1 rounded-xs border border-line bg-surface px-4 text-lg outline-none focus:border-ink"
        />
        {result && (
          <span className="text-sm text-ink-3" role="status">
            {matches.length} scene{matches.length === 1 ? '' : 's'} · {result.mode} search
          </span>
        )}
      </div>

      {tracks.length === 0 ? (
        <EmptyState title="No subtitle files yet" action={<Button variant="primary" onClick={() => fileRef.current?.click()}>Import a subtitle file</Button>}>
          <p>
            Hanzi Atlas does not ship film clips: movies are copyrighted, and their subtitles cannot be redistributed. Import Chinese subtitles you are allowed to use (for example
            from your own DVDs or openly licensed videos). Videos stay on your device and are never uploaded or stored.
          </p>
        </EmptyState>
      ) : null}

      {q.trim() && <ExternalSearch q={q} />}

      {tracks.length > 0 && (
        <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
          <div className="min-w-0">
            {active ? (
              <Player
                key={active.cue.trackId}
                match={active}
                src={videos[active.cue.trackId]}
                track={tracks.find((t) => t.id === active.cue.trackId)!}
                onPrev={() => {
                  const i = matches.indexOf(active)
                  if (i > 0) setActive(matches[i - 1]!)
                }}
                onNext={() => {
                  const i = matches.indexOf(active)
                  if (i < matches.length - 1) setActive(matches[i + 1]!)
                }}
              />
            ) : (
              <Card className="p-6 text-sm text-ink-3">{q.trim() ? (matches.length ? 'Pick a scene from the list.' : 'No scene matches in your files.') : 'Type a phrase to search your subtitle files.'}</Card>
            )}
          </div>
          <div className="min-w-0">
            {matches.length > 0 && (
              <>
                <SectionTitle>Scenes</SectionTitle>
                <ul className="max-h-[60vh] divide-y divide-line overflow-auto rounded-xs border border-line bg-surface">
                  {matches.slice(0, 300).map((m) => {
                    const t = tracks.find((x) => x.id === m.cue.trackId)
                    return (
                      <li key={`${m.cue.trackId}-${m.cue.idx}`}>
                        <button type="button" onClick={() => setActive(m)} className={cx('block w-full px-3 py-2 text-left hover:bg-surface-2', active === m && 'bg-surface-2')}>
                          <Highlighted m={m} />
                          <span className="mt-0.5 block text-[11px] text-ink-3">
                            {t?.name} · {formatTime(m.cue.start)}
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </>
            )}
            <SectionTitle>Your files</SectionTitle>
            <ul className="space-y-1 text-sm">
              {tracks.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  <span className="truncate text-ink">{t.name}</span>
                  <span className="text-xs text-ink-3">{t.lines.length} lines</span>
                  {videos[t.id] ? <Tag tone="jade">video attached</Tag> : t.videoName ? <Tag title="Re-import the video file to play it this session">video: re-attach</Tag> : null}
                  <button type="button" className="ml-auto text-xs text-ink-3 hover:text-cinnabar" onClick={() => void db.subtitles.delete(t.id)}>
                    remove
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-3">Subtitle text is stored locally (and included in backups). Video files are only referenced for this session.</p>
          </div>
        </div>
      )}
      <p className="mt-8 text-xs text-ink-3">
        Pinyin for subtitle lines is generated automatically (pinyin-pro) and may be wrong for some polyphonic characters. Dictionary entries: {dict.words.length.toLocaleString()} words.
      </p>
    </>
  )
}

function Highlighted({ m }: { m: CueMatch }) {
  const han = [...m.cue.han]
  return (
    <span lang="zh-CN" className="hanzi text-lg text-ink">
      {han.slice(0, m.from).join('')}
      <mark className="rounded-xs bg-gold/25 text-ink">{han.slice(m.from, m.to).join('')}</mark>
      {han.slice(m.to).join('')}
    </span>
  )
}

function Player({ match, src, track, onPrev, onNext }: { match: CueMatch; src: string | undefined; track: SubtitleTrackRow; onPrev: () => void; onNext: () => void }) {
  const dict = useDictionary()
  const video = useRef<HTMLVideoElement>(null)
  const [rate, setRate] = useState(1)
  const [loop, setLoop] = useState<null | { a: number; b: number }>(null)
  const [saved, setSaved] = useState(false)
  const cue = match.cue
  const ctx = track.lines.slice(Math.max(0, cue.idx - 1), cue.idx + 2)

  useEffect(() => {
    const v = video.current
    if (!v) return
    v.currentTime = Math.max(0, cue.start - 0.3)
    v.playbackRate = rate
    void v.play().catch(() => {})
    setLoop(null)
    setSaved(false)
  }, [cue]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const v = video.current
    if (!v) return
    v.playbackRate = rate
  }, [rate])

  useEffect(() => {
    const v = video.current
    if (!v || !loop) return
    const onTime = () => {
      if (v.currentTime > loop.b) v.currentTime = loop.a
    }
    v.addEventListener('timeupdate', onTime)
    return () => v.removeEventListener('timeupdate', onTime)
  }, [loop])

  // annotate the line with vocabulary (forward maximum matching against the dictionary)
  const tokens = useMemo(() => {
    const chars = [...cue.text]
    const out: { t: string; word: boolean; lvl?: number | undefined }[] = []
    for (let i = 0; i < chars.length; ) {
      if (!HAN.test(chars[i]!)) {
        out.push({ t: chars[i]!, word: false })
        i++
        continue
      }
      let len = Math.min(6, chars.length - i)
      for (; len > 1; len--) if (dict.bySimp.has(chars.slice(i, i + len).join(''))) break
      const t = chars.slice(i, i + len).join('')
      const w = dict.bySimp.get(t)?.[0]
      out.push({ t, word: !!w || dict.chars.has(t), lvl: w?.lv.hsk2021 })
      i += len
    }
    return out
  }, [cue.text, dict])

  return (
    <Card className="overflow-hidden">
      {src ? (
        <video ref={video} src={src} controls className="aspect-video w-full bg-black" />
      ) : (
        <div className="p-4">
          <Notice>No video attached for “{track.name}”. Import the matching video file to watch the scene — it stays on your device.</Notice>
        </div>
      )}
      <div className="p-5">
        <p className="mb-1 text-xs text-ink-3">
          {track.name} · {formatTime(cue.start)}–{formatTime(cue.end)} · <Tag>your file</Tag>
        </p>
        <p lang="zh-CN" className="text-2xl leading-relaxed">
          {tokens.map((tk, i) =>
            tk.word ? (
              <span key={i} className="relative">
                <WordLink simp={tk.t} className={cx(tk.lvl === undefined ? 'decoration-ink-3' : '', 'underline decoration-dotted underline-offset-4')} />
                {tk.lvl !== undefined && <sup className="font-sans text-[9px] text-ink-3">{tk.lvl}</sup>}
              </span>
            ) : (
              <span key={i} className="hanzi text-ink-2">
                {tk.t}
              </span>
            ),
          )}
        </p>
        <p className="mt-1 text-[11px] text-ink-3">Superscripts: HSK 2021 level of each word (segmentation is automatic).</p>
        <div className="mt-3 space-y-0.5 text-sm text-ink-3">
          {ctx.map((l, i) => (
            <p key={i} className={cx('hanzi', l.start === cue.start && 'text-ink')}>
              {formatTime(l.start)} {l.text}
            </p>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={onPrev}>
            ← Prev scene
          </Button>
          <Button size="sm" onClick={onNext}>
            Next scene →
          </Button>
          {src && (
            <>
              <Button size="sm" onClick={() => video.current && ((video.current.currentTime = cue.start - 0.3), void video.current.play())}>
                Replay line
              </Button>
              <Button size="sm" variant={loop ? 'primary' : 'outline'} onClick={() => setLoop(loop ? null : { a: Math.max(0, cue.start - 0.3), b: cue.end + 0.2 })}>
                A–B loop
              </Button>
              <Segmented label="Speed" value={rate} onChange={setRate} options={[0.5, 0.75, 1].map((r) => ({ value: r, label: `${r}×` }))} />
            </>
          )}
          <Button
            size="sm"
            variant="quiet"
            onClick={async () => {
              await db.sentences.put({ id: `sub:${track.id}:${cue.idx}`, zh: cue.text, source: `${track.name} @ ${formatTime(cue.start)}`, addedAt: Date.now() })
              setSaved(true)
            }}
          >
            {saved ? 'Saved ✓' : 'Save line'}
          </Button>
        </div>
      </div>
    </Card>
  )
}

function ExternalSearch({ q }: { q: string }) {
  return (
    <p className="mb-6 flex flex-wrap items-center gap-2 text-sm text-ink-3">
      Search elsewhere (opens external sites):
      <a className="inline-flex items-center gap-1 text-accent underline" href={`https://youglish.com/pronounce/${encodeURIComponent(q.trim())}/chinese`} target="_blank" rel="noreferrer noopener">
        YouGlish <ExternalLink size={12} aria-hidden />
      </a>
      <a className="inline-flex items-center gap-1 text-accent underline" href={`https://tatoeba.org/en/sentences/search?from=cmn&query=${encodeURIComponent(q.trim())}`} target="_blank" rel="noreferrer noopener">
        Tatoeba <ExternalLink size={12} aria-hidden />
      </a>
    </p>
  )
}

import { useState } from 'react'
import { Bookmark, BookmarkCheck, ExternalLink } from 'lucide-react'
import { useLiveQuery } from 'dexie-react-hooks'
import { pinyinTokensOf, tokensOf, zhOf } from '@/data/load'
import type { SentenceRecord } from '@/data/types'
import { db } from '@/db/db'
import { useSettings } from '@/db/settings'
import { AudioButton, WordLink } from '@/design/chinese'
import { cx } from '@/design/ui'

const isPunct = (t: string) => !/\p{Script=Han}/u.test(t)

export function SentenceView({
  s,
  highlight,
  showPinyin,
  showTranslation,
  size = 'md',
  hideWord,
}: {
  s: SentenceRecord
  highlight?: string
  showPinyin?: boolean
  showTranslation?: boolean
  size?: 'md' | 'lg'
  /** replace this token with a blank (cloze) */
  hideWord?: string
}) {
  const settings = useSettings()
  const [localPy, setLocalPy] = useState<boolean | null>(null)
  const [localEn, setLocalEn] = useState<boolean | null>(null)
  const py = localPy ?? showPinyin ?? settings.showPinyin
  const en = localEn ?? showTranslation ?? true
  const toks = tokensOf(s)
  const pys = pinyinTokensOf(s)
  const zh = zhOf(s)
  const saved = useLiveQuery(() => db.sentences.get(String(s.id)), [s.id])

  return (
    <div className="group">
      <div className="flex items-start gap-3">
        <p lang="zh-CN" className={cx('flex flex-wrap items-end gap-x-0.5 gap-y-1', size === 'lg' ? 'text-3xl' : 'text-xl')}>
          {toks.map((t, i) =>
            isPunct(t) ? (
              <span key={i} className="hanzi text-ink-2">
                {t}
              </span>
            ) : (
              <ruby key={i} className="hanzi">
                {hideWord && t === hideWord ? (
                  <span className="inline-block min-w-[2em] border-b-2 border-accent text-transparent">{t}</span>
                ) : (
                  <WordLink simp={t} className={cx('px-0.5', highlight === t && 'bg-gold/20 text-ink')}>
                    {t}
                  </WordLink>
                )}
                <rt className={cx('pinyin font-sans text-[11px] text-ink-3', (!py || (hideWord && t === hideWord)) && 'invisible')}>{pys[i]}</rt>
              </ruby>
            ),
          )}
        </p>
        <div className="ml-auto flex shrink-0 gap-1 pt-1">
          <AudioButton text={zh} size="sm" label="sentence" />
          <AudioButton text={zh} size="sm" label="sentence slowly" rate={0.55} />
          <button
            type="button"
            className="inline-flex h-7 w-7 items-center justify-center rounded-xs text-ink-3 hover:text-accent"
            aria-label={saved ? 'Remove from saved sentences' : 'Save sentence'}
            title={saved ? 'Saved' : 'Save sentence (sentence mining)'}
            onClick={async () => {
              if (saved) await db.sentences.delete(String(s.id))
              else await db.sentences.put({ id: String(s.id), zh, en: s.en, source: `tatoeba:${s.id}`, addedAt: Date.now() })
            }}
          >
            {saved ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
          </button>
        </div>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3 text-sm">
        {en ? <span className="text-ink-2">{s.en}</span> : <span className="text-ink-3 italic">translation hidden</span>}
        <span className="flex gap-2 text-[11px] text-ink-3 opacity-80 group-hover:opacity-100">
          <button type="button" className="hover:text-ink" onClick={() => setLocalPy(!py)}>
            {py ? 'hide' : 'show'} pinyin
          </button>
          <button type="button" className="hover:text-ink" onClick={() => setLocalEn(!en)}>
            {en ? 'hide' : 'show'} English
          </button>
          <a
            href={`https://tatoeba.org/en/sentences/show/${s.id}`}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-0.5 hover:text-ink"
            title="Source: Tatoeba (CC BY 2.0 FR). Pinyin is automatic."
          >
            Tatoeba #{s.id} <ExternalLink size={10} aria-hidden />
          </a>
        </span>
      </div>
    </div>
  )
}

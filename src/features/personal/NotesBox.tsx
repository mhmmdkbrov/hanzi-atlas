import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { Button } from '@/design/ui'

export function NotesBox({ itemId }: { itemId: string }) {
  const note = useLiveQuery(() => db.notes.get(itemId), [itemId])
  const [text, setText] = useState('')
  const [saved, setSaved] = useState(false)
  useEffect(() => setText(note?.text ?? ''), [note?.text])
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        if (text.trim()) await db.notes.put({ itemId, text: text.trim(), updatedAt: Date.now() })
        else await db.notes.delete(itemId)
        setSaved(true)
        setTimeout(() => setSaved(false), 1500)
      }}
    >
      <label htmlFor={`note-${itemId}`} className="sr-only">
        Personal note
      </label>
      <textarea
        id={`note-${itemId}`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={3}
        placeholder="Anything that helps you: usage, a song lyric reference, a teacher’s tip…"
        className="w-full rounded-xs border border-line bg-surface p-3 text-sm text-ink outline-none focus:border-ink"
      />
      <div className="mt-2 flex items-center gap-3">
        <Button type="submit" size="sm">
          Save note
        </Button>
        {saved && (
          <span className="text-xs text-jade" role="status">
            Saved
          </span>
        )}
      </div>
    </form>
  )
}

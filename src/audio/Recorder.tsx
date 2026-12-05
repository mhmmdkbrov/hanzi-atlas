/**
 * Microphone recorder (MediaRecorder). Recordings stay in memory on this device and
 * are never uploaded or scored. Self-comparison only.
 */
import { useEffect, useRef, useState } from 'react'
import { Mic, Square } from 'lucide-react'
import { Button } from '@/design/ui'

export function useRecorder() {
  const [state, setState] = useState<'idle' | 'recording' | 'denied' | 'unsupported'>(() =>
    typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia ? 'unsupported' : 'idle',
  )
  const [url, setUrl] = useState<string | null>(null)
  const rec = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  useEffect(() => () => {
    if (url) URL.revokeObjectURL(url)
  }, [url])

  const start = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const r = new MediaRecorder(stream)
      chunks.current = []
      r.ondataavailable = (e) => chunks.current.push(e.data)
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        const blob = new Blob(chunks.current, { type: r.mimeType })
        setUrl((old) => {
          if (old) URL.revokeObjectURL(old)
          return URL.createObjectURL(blob)
        })
        setState('idle')
      }
      rec.current = r
      r.start()
      setState('recording')
    } catch {
      setState('denied')
    }
  }
  const stop = () => rec.current?.state === 'recording' && rec.current.stop()
  return { state, url, start, stop }
}

export function RecorderControls({ label = 'Record yourself' }: { label?: string }) {
  const r = useRecorder()
  if (r.state === 'unsupported') return <p className="text-xs text-ink-3">Recording is not supported in this browser.</p>
  return (
    <div className="flex flex-wrap items-center gap-3">
      {r.state === 'recording' ? (
        <Button variant="danger" onClick={r.stop}>
          <Square size={14} /> Stop
        </Button>
      ) : (
        <Button onClick={() => void r.start()}>
          <Mic size={16} /> {label}
        </Button>
      )}
      {r.state === 'recording' && (
        <span className="flex items-center gap-2 text-sm text-cinnabar" role="status">
          <span className="h-2 w-2 animate-pulse rounded-full bg-cinnabar" /> recording…
        </span>
      )}
      {r.url && r.state !== 'recording' && <audio src={r.url} controls className="h-9" aria-label="Your recording" />}
      {r.state === 'denied' && <p className="text-xs text-cinnabar">Microphone permission was denied.</p>}
    </div>
  )
}

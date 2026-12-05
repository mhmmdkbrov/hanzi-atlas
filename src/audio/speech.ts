/**
 * Audio providers. Only browser speech synthesis ships today; it is always labelled
 * as synthesized audio. Availability depends on the OS / browser voices installed.
 */

export interface AudioProvider {
  id: string
  label: string
  available(): Promise<boolean>
  speak(text: string, opts?: { rate?: number }): Promise<void>
  stop(): void
}

function zhVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return []
  return speechSynthesis
    .getVoices()
    .filter((v) => /^(zh|cmn)([-_](CN|Hans|SG))?/i.test(v.lang) && !/HK|TW|yue/i.test(v.lang))
}

let voicesReady: Promise<SpeechSynthesisVoice[]> | null = null
function waitForVoices(): Promise<SpeechSynthesisVoice[]> {
  if (typeof speechSynthesis === 'undefined') return Promise.resolve([])
  if (!voicesReady) {
    voicesReady = new Promise((resolve) => {
      const now = zhVoices()
      if (speechSynthesis.getVoices().length) return resolve(now)
      const done = () => resolve(zhVoices())
      speechSynthesis.addEventListener('voiceschanged', done, { once: true })
      setTimeout(done, 1500)
    })
  }
  return voicesReady
}

const VOICE_KEY = 'hanzi-atlas-voice'

export const webSpeech: AudioProvider = {
  id: 'web-speech',
  label: 'Synthesized voice (browser)',
  async available() {
    return (await waitForVoices()).length > 0
  },
  async speak(text, opts) {
    const voices = await waitForVoices()
    if (!voices.length) throw new Error('No Mandarin voice installed in this browser.')
    speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const preferred = localStorage.getItem(VOICE_KEY)
    u.voice = voices.find((v) => v.voiceURI === preferred) ?? voices.find((v) => /zh-CN/i.test(v.lang)) ?? voices[0]!
    u.lang = u.voice.lang
    u.rate = opts?.rate ?? 0.8
    await new Promise<void>((resolve) => {
      u.onend = () => resolve()
      u.onerror = () => resolve()
      speechSynthesis.speak(u)
    })
  },
  stop() {
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
  },
}

export async function listZhVoices() {
  return waitForVoices()
}
export function setPreferredVoice(uri: string) {
  localStorage.setItem(VOICE_KEY, uri)
}
export function getPreferredVoice() {
  return localStorage.getItem(VOICE_KEY)
}

export const audio: AudioProvider = webSpeech

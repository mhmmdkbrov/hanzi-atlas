import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_SETTINGS, type Settings } from './db'

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get('main')
  return { ...DEFAULT_SETTINGS, ...s }
}

export async function updateSettings(patch: Partial<Omit<Settings, 'key'>>): Promise<void> {
  const cur = await getSettings()
  await db.settings.put({ ...cur, ...patch, key: 'main' })
}

/** Live settings; returns defaults until IndexedDB answers. */
export function useSettings(): Settings {
  return useLiveQuery(() => getSettings(), [], DEFAULT_SETTINGS)
}

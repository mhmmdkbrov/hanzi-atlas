/**
 * Full JSON backup / restore of learner data. Educational datasets are not included
 * (they ship with the app). Format is versioned for forward compatibility.
 */
import { db, TABLES } from './db'
import { reviveCard } from '@/domain/scheduler'
import { updateSettings } from './settings'

export const BACKUP_FORMAT = 'hanzi-atlas-backup'
export const BACKUP_VERSION = 1

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  app: string
  tables: Record<string, unknown[]>
}

export async function exportBackup(): Promise<Backup> {
  const tables: Record<string, unknown[]> = {}
  await db.transaction('r', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) tables[t] = await db.table(t).toArray()
  })
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), app: 'Hanzi Atlas', tables }
}

export function backupFileName(d = new Date()) {
  return `hanzi-atlas-backup-${d.toISOString().slice(0, 10)}.json`
}

export class BackupError extends Error {}

export function validateBackup(data: unknown): Backup {
  if (!data || typeof data !== 'object') throw new BackupError('File is not a JSON object.')
  const b = data as Partial<Backup>
  if (b.format !== BACKUP_FORMAT) throw new BackupError('This file is not a Hanzi Atlas backup.')
  if (typeof b.version !== 'number' || b.version > BACKUP_VERSION)
    throw new BackupError(`Backup version ${String(b.version)} is newer than this app supports.`)
  if (!b.tables || typeof b.tables !== 'object') throw new BackupError('Backup has no tables.')
  for (const [name, rows] of Object.entries(b.tables)) {
    if (!(TABLES as readonly string[]).includes(name)) throw new BackupError(`Unknown table "${name}".`)
    if (!Array.isArray(rows)) throw new BackupError(`Table "${name}" is not a list.`)
  }
  return b as Backup
}

/** Replace all learner data with the backup's contents (atomic). */
export async function restoreBackup(backup: Backup): Promise<{ rows: number }> {
  let rows = 0
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      await db.table(t).clear()
      let data = (backup.tables[t] ?? []) as Record<string, unknown>[]
      if (t === 'cards') {
        data = data.map((row) => ({ ...row, card: reviveCard(row.card as never) }))
      }
      await db.table(t).bulkPut(data)
      rows += data.length
    }
  })
  return { rows }
}

export async function markBackedUp() {
  await updateSettings({ lastBackupAt: Date.now() })
}

export async function clearAllData() {
  await db.transaction('rw', TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) await db.table(t).clear()
  })
}

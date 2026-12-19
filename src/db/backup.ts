import { localDateTime } from '../lib/date.ts'
import { ensureDefaultObjectives } from './actions.ts'
import { db, getSettings, saveSettings } from './db.ts'

export const markBackupDone = () => saveSettings({ lastBackupAt: localDateTime() })
import { TABLES, type TableName } from './schema.ts'
import { parseBackup, SCHEMA_VERSION } from './validate.ts'

const names = Object.keys(TABLES) as TableName[]

/** Le code PIN reste sur l'appareil : il n'entre jamais dans une sauvegarde. */
export async function exportBackupJSON(): Promise<string> {
  const exportedAt = localDateTime()
  const data = await db.transaction('r', db.tables, async () =>
    Object.fromEntries(await Promise.all(names.map(async (n) => [n, await db.table(n).toArray()]))),
  )
  data.settings = data.settings.map(({ pinHash, pinSalt, lastBackupAt, ...kept }: Record<string, unknown>) => kept)
  return JSON.stringify({ app: 'istiqama', schemaVersion: SCHEMA_VERSION, exportedAt, data }, null, 2)
}

/** Remplace toutes les données, après validation puis confirmation. Renvoie false si annulé. */
export async function importBackupJSON(json: string, confirmOverwrite: (exportedAt: string) => boolean): Promise<boolean> {
  const backup = parseBackup(json)
  if (!confirmOverwrite(backup.exportedAt)) return false
  // Une seule transaction : en cas d'échec, les données actuelles restent intactes.
  await db.transaction('rw', db.tables, async () => {
    const { pinHash, pinSalt, lastBackupAt } = await getSettings()
    for (const n of names) {
      await db.table(n).clear()
      await db.table(n).bulkAdd(backup.data[n])
    }
    await saveSettings({ pinHash, pinSalt, lastBackupAt })
  })
  await ensureDefaultObjectives()
  return true
}

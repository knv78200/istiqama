import { parseRappel } from '../lib/rappel.ts'
import { db, getSettings, saveSettings } from './db.ts'

/** Ajoute l'historique de « rappel » sans écraser ce qui est déjà saisi ; relancer ne duplique rien. */
export async function importRappel(json: string): Promise<number> {
  const data = parseRappel(json)
  await db.transaction('rw', [db.prayerLogs, db.dayLogs, db.incidents, db.urgeWins, db.settings], async () => {
    const settings = await getSettings()
    // Le plan remonte au début de « rappel » seulement si Istiqama n'a rien d'antérieur à préserver.
    const older = settings.planStart ? await db.prayerLogs.where('date').below(settings.planStart).filter((p) => !p.isDemo).count() : 0

    for (const row of data.prayerLogs) if (!(await db.prayerLogs.where({ date: row.date, prayer: row.prayer }).first())) await db.prayerLogs.put(row)
    // La saisie existante l'emporte champ par champ.
    for (const day of data.days) await db.dayLogs.put({ ...day, ...(await db.dayLogs.get(day.date)) })
    for (const { date, time } of data.falls)
      if (!(await db.incidents.where('date').equals(date).filter((i) => i.time === time).first()))
        await db.table('incidents').add({ date, time, category: 'cat_b', triggers: [], repented: true })
    for (const { triggers, ...urge } of data.urges)
      if (!(await db.urgeWins.where('date').equals(urge.date).filter((w) => w.time === urge.time).first())) await db.table('urgeWins').add(urge)

    const start = data.start && !older && (!settings.planStart || data.start < settings.planStart) ? data.start : undefined
    await saveSettings({
      ...(start && { planStart: start }),
      ...(data.phase && { phaseFloor: Math.max(data.phase, settings.phaseFloor ?? 1) }),
      protection: [...new Set([...(settings.protection ?? []), ...data.protection])],
    })
  })
  return new Set([...data.prayerLogs, ...data.days].map((r) => r.date)).size
}

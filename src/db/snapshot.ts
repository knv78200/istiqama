import type { Snapshot } from '../engine/dayStatus.ts'
import { db, getSettings } from './db.ts'

/** Toutes les saisies entre deux dates incluses ; réutilisable par les statistiques. */
export async function loadSnapshot(from: string, to: string): Promise<Snapshot> {
  const [objectives, dayLogs, prayerLogs, objectiveLogs, incidents, urgeWins, settings] = await Promise.all([
    db.objectives.toArray(),
    db.dayLogs.where('date').between(from, to, true, true).toArray(),
    db.prayerLogs.where('date').between(from, to, true, true).toArray(),
    db.objectiveLogs.where('date').between(from, to, true, true).toArray(),
    db.incidents.where('date').between(from, to, true, true).toArray(),
    db.urgeWins.where('date').between(from, to, true, true).toArray(),
    getSettings(),
  ])
  return { objectives, dayLogs, prayerLogs, objectiveLogs, incidents, urgeWins, prayersRequired: settings.prayersRequired, planStart: settings.planStart, phaseFloor: settings.phaseFloor }
}

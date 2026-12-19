import type { Rows } from '../db/schema.ts'
import { isHeld } from './plan.ts'

export type DayStatus = 'reussie' | 'partielle' | 'ecart' | 'vide'

export type Snapshot = {
  objectives: Rows['objectives'][]
  dayLogs: Rows['dayLogs'][]
  prayerLogs: Rows['prayerLogs'][]
  objectiveLogs: Rows['objectiveLogs'][]
  incidents: Rows['incidents'][]
  urgeWins: Rows['urgeWins'][]
  prayersRequired?: number
  /** Début du plan : à partir de cette date, « réussie » veut dire « journée tenue ». */
  planStart?: string
  phaseFloor?: number
}

const DAY_VALUES = ['note', 'coran', 'istighfar', 'salawat', 'rawatib', 'tasbih', 'am', 'pm', 'fast'] as const
/** Une ligne de jour sans rien de saisi (jour allégé seul) ne remplit pas la journée. */
export const hasEntry = (d: Rows['dayLogs']) => DAY_VALUES.some((k) => d[k])

/** Statut déduit des saisies, jamais stocké : une correction rétroactive le change aussitôt. */
export function getDayStatus(date: string, s: Snapshot): DayStatus {
  const on = <T extends { date: string }>(rows: T[]) => rows.filter((r) => r.date === date)
  if (on(s.incidents).length) return 'ecart'

  const prayers = on(s.prayerLogs)
  // Une case décochée ou un compteur remis à zéro n'est pas une saisie.
  const logs = on(s.objectiveLogs).filter((l) => l.done || l.count)
  if (!prayers.length && !logs.length && !on(s.urgeWins).length && !on(s.dayLogs).some(hasEntry)) return 'vide'

  if (s.planStart && date >= s.planStart)
    return isHeld(date, { ...s, dayLogs: on(s.dayLogs), prayerLogs: prayers, objectiveLogs: logs }) ? 'reussie' : 'partielle'

  const kept = prayers.filter((p) => p.status !== 'manquee').length
  // Priorités : les « Socles » qui existaient ce jour-là. Un socle masqué ne compte que s'il a été coché.
  const socles = s.objectives.filter((o) => o.group === 'socle' && o.createdOn <= date)
  const done = (id: number) => logs.some((l) => l.objectiveId === id && l.done)
  const soclesOk = socles.every((o) => !o.active || done(o.id))
  return kept >= (s.prayersRequired ?? 5) && soclesOk ? 'reussie' : 'partielle'
}

/** Découpe une fois par date, pour éviter de refiltrer tout l'historique à chaque jour. */
export function splitByDay(s: Snapshot): (date: string) => Snapshot {
  const group = <T extends { date: string }>(rows: T[]) => {
    const map = new Map<string, T[]>()
    for (const row of rows) {
      const list = map.get(row.date)
      if (list) list.push(row)
      else map.set(row.date, [row])
    }
    return (date: string) => map.get(date) ?? []
  }
  const dayLogs = group(s.dayLogs)
  const prayerLogs = group(s.prayerLogs)
  const objectiveLogs = group(s.objectiveLogs)
  const incidents = group(s.incidents)
  const urgeWins = group(s.urgeWins)
  return (date) => ({
    objectives: s.objectives,
    prayersRequired: s.prayersRequired,
    planStart: s.planStart,
    phaseFloor: s.phaseFloor,
    dayLogs: dayLogs(date),
    prayerLogs: prayerLogs(date),
    objectiveLogs: objectiveLogs(date),
    incidents: incidents(date),
    urgeWins: urgeWins(date),
  })
}

export function monthSummary(statuses: DayStatus[]) {
  const n = { reussie: 0, partielle: 0, ecart: 0, vide: 0 }
  for (const status of statuses) n[status]++
  const filled = n.reussie + n.partielle + n.ecart
  return { ...n, cleanRate: filled ? Math.round(((filled - n.ecart) / filled) * 100) : undefined }
}

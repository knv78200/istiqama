import { getDayStatus, splitByDay, type Snapshot } from '../engine/dayStatus.ts'

/** Une ligne par jour renseigné, sans note ni titre. Point-virgule : ouvert tel quel par un tableur français. */
export function dailyCsv(s: Snapshot): string {
  const day = splitByDay(s)
  const dates = [...new Set([s.dayLogs, s.prayerLogs, s.objectiveLogs, s.incidents, s.urgeWins].flatMap((rows) => rows.map((r) => r.date)))].sort()
  const rows = dates.map((date) => {
    const d = day(date)
    const at = (status: string) => d.prayerLogs.filter((p) => p.status === status).length
    return [date, getDayStatus(date, d), at('mosquee'), at('maison'), at('retard'), at('manquee'), d.objectiveLogs.filter((l) => l.done).length, d.incidents.length, d.urgeWins.length].join(';')
  })
  return ['date;statut;mosquee;maison;retard;manquee;objectifs;ecarts;envies', ...rows].join('\r\n') + '\r\n'
}

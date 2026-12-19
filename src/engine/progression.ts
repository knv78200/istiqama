import { getDayStatus, splitByDay, type Snapshot } from './dayStatus.ts'
import { IMPOSED_KEYS, isGold, MINIMUM_PAGES, replayPlan } from './plan.ts'

export const XP = {
  prayer: { mosquee: 30, maison: 20, retard: 10, manquee: 0 },
  socle: 20,
  progressif: 10,
  // Compteur : 5, plus 5 par centaine atteinte (50 au maximum en plus).
  counterBase: 5,
  counterPerHundred: 5,
  bouclier: 15,
  urgeWin: 50,
  urgeWinsPerDay: 3,
  repentance: 15,
  greenDay: 40,
  goldDay: 20,
  adhkar: 10,
  fast: 15,
  incidentDayCap: 80,
}

export const RANKS = ['Éveil', 'Intention', 'Pas', 'Discipline', 'Vigilance', 'Constance', 'Ancrage', 'Clarté', 'Fermeté', 'Istiqama']
// Premier palier atteignable en un à deux jours, puis progression graduelle.
const THRESHOLDS = [0, 200, 600, 1300, 2500, 4500, 7500, 12000, 18000, 26000]
/** XP à partir duquel un rang (1 à 10) est atteint. */
export const rankThreshold = (rank: number) => THRESHOLDS[rank - 1]
export const rankFor = (xp: number) => THRESHOLDS.findLastIndex((t) => xp >= t) + 1

export const MAX_SHIELDS = 2
const SHIELD_EVERY = 7
const multiplierFor = (streak: number) => 1 + Math.min(5, Math.floor(streak / SHIELD_EVERY)) / 10

/** Rejoue tout l'historique : une correction rétroactive se répercute sans compteur à réparer. */
export function replayProgress(s: Snapshot, today: string) {
  const split = splitByDay(s)
  const dates = [...new Set([s.dayLogs, s.prayerLogs, s.objectiveLogs, s.incidents, s.urgeWins].flatMap((rows) => rows.map((r) => r.date)))]
    .filter((d) => d <= today)
    .sort()
  const objectives = new Map(s.objectives.map((o) => [o.id, o]))

  const plan = replayPlan(s, today)
  let xp = 0
  let shields = 0
  let clean = 0 // jours propres depuis le dernier bouclier ou écart
  let streak = 0 // jours propres que seul un écart sans bouclier remet à zéro

  for (const date of dates) {
    const day = split(date)
    const status = getDayStatus(date, day)
    if (status === 'vide') continue // ni compté ni cassant

    if (status === 'ecart') {
      if (shields) shields--
      else streak = 0
      clean = 0
    }

    let base = day.prayerLogs.reduce((sum, p) => sum + XP.prayer[p.status], 0)
    for (const log of day.objectiveLogs) {
      const objective = objectives.get(log.objectiveId)
      if (!log.done || !objective) continue
      // Les pages de Coran se comptent, mais valent comme un objectif coché.
      if (objective.target && !objective.unit) base += XP.counterBase + XP.counterPerHundred * Math.min(10, Math.floor((log.count ?? 0) / 100))
      else base += XP[objective.group]
    }
    base += XP.urgeWin * Math.min(day.urgeWins.length, XP.urgeWinsPerDay)
    if (day.incidents.some((i) => i.repented)) base += XP.repentance
    if (status === 'reussie') base += XP.greenDay

    const log = day.dayLogs[0]
    if (log) {
      const { levels, phase } = plan.at(date)
      if ((log.coran ?? 0) >= MINIMUM_PAGES) base += XP.socle
      for (const key of IMPOSED_KEYS) if (key !== 'coran' && (log[key] ?? 0) >= levels[key]) base += XP.progressif
      base += XP.adhkar * (Number(!!log.am) + Number(!!log.pm)) + (log.fast ? XP.fast : 0)
      if (status !== 'ecart' && s.planStart && date >= s.planStart && isGold(date, day, levels, phase)) base += XP.goldDay
    }

    const gained = Math.round(base * multiplierFor(streak))
    xp += status === 'ecart' ? Math.min(gained, XP.incidentDayCap) : gained

    // La journée en cours ne compte qu'une fois terminée.
    if (status !== 'ecart' && date < today) {
      streak++
      if (++clean === SHIELD_EVERY) {
        shields = Math.min(MAX_SHIELDS, shields + 1)
        clean = 0
      }
    }
  }
  return { xp, shields, streak, multiplier: multiplierFor(streak) }
}

// Plan en 3 phases (mosquée) et objectifs imposés dont les paliers suivent la régularité. Tout est déduit, rien n'est stocké.
import type { PrayerKey, Rows } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { splitByDay, type Snapshot } from './dayStatus.ts'

export const PHASES: { name: string; mosque: PrayerKey[] }[] = [
  { name: 'Fondations', mosque: ['fajr', 'isha'] },
  { name: 'Constance', mosque: ['fajr', 'maghrib', 'isha'] },
  { name: 'Dépassement', mosque: ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] },
]

// Seuils propres à l'application, pas des obligations religieuses.
export const IMPOSED = {
  coran: { label: 'Coran', unit: 'pages', start: 2, step: 1, max: 20, adds: [1] },
  istighfar: { label: 'Istighfar', unit: '', start: 100, step: 50, max: 500, adds: [1, 33, 100] },
  salawat: { label: 'Prière sur le Prophète ﷺ', unit: '', start: 10, step: 10, max: 100, adds: [1, 10] },
  rawatib: { label: 'Rawatib', unit: 'rak’at', start: 2, step: 2, max: 12, adds: [2] },
}
export type ImposedKey = keyof typeof IMPOSED
export const IMPOSED_KEYS = Object.keys(IMPOSED) as ImposedKey[]
export type Levels = Record<ImposedKey, number>

export const MINIMUM_PAGES = 2
export const PHASE_DAYS = 20
export const LIGHT_DAYS_PER_MONTH = 4
const MAX_UPS = 2

export const mondayOf = (date: string) => shiftDate(date, -((new Date(`${date}T12:00`).getDay() + 6) % 7))

type DayLog = Rows['dayLogs'] | undefined
const prayedOnTime = (day: Snapshot) => day.prayerLogs.filter((p) => p.status === 'mosquee' || p.status === 'maison').length
const atMosque = (day: Snapshot, prayers: PrayerKey[]) => prayers.every((k) => day.prayerLogs.some((p) => p.prayer === k && p.status === 'mosquee'))

/** Le minimum fixe qui fait une « journée tenue » : prières à l'heure, Coran, adhkar, et ses propres priorités. */
export function isHeld(date: string, day: Snapshot) {
  const log: DayLog = day.dayLogs[0]
  const socles = day.objectives.filter((o) => o.group === 'socle' && o.active && o.createdOn <= date)
  return (
    prayedOnTime(day) === 5 &&
    (log?.coran ?? 0) >= MINIMUM_PAGES &&
    !!log?.am &&
    !!log.pm &&
    socles.every((o) => day.objectiveLogs.some((l) => l.objectiveId === o.id && l.done))
  )
}

/** Journée « réussie » (dorée) : le minimum, les paliers du moment et les prières de la phase à la mosquée. */
export function isGold(date: string, day: Snapshot, levels: Levels, phase: number) {
  const log: DayLog = day.dayLogs[0]
  return !log?.light && isHeld(date, day) && IMPOSED_KEYS.every((k) => (log?.[k] ?? 0) >= levels[k]) && atMosque(day, PHASES[phase - 1].mosque)
}

/** Paliers de la semaine suivante, d'après les 7 jours qui viennent de finir. */
function nextLevels(levels: Levels, week: Snapshot[]): Levels {
  const logs = week.map((d): DayLog => d.dayLogs[0])
  const light = logs.filter((l) => l?.light).length
  const scores = IMPOSED_KEYS.map((key) => ({ key, n: logs.filter((l) => !l?.light && (l?.[key] ?? 0) >= levels[key]).length }))
  const next = { ...levels }
  const ups = scores.filter((s) => s.n >= 5 && levels[s.key] < IMPOSED[s.key].max).sort((a, b) => b.n - a.n)
  for (const { key } of ups.slice(0, MAX_UPS)) next[key] = Math.min(IMPOSED[key].max, levels[key] + IMPOSED[key].step)
  // Les jours allégés comptent en faveur : ils ne font jamais redescendre.
  for (const { key, n } of scores) if (n + light <= 2) next[key] = Math.max(IMPOSED[key].start, levels[key] - IMPOSED[key].step)
  return next
}

/** Rejoue le plan depuis son début : phase et paliers en vigueur à chaque date. */
export function replayPlan(s: Snapshot, until: string) {
  const split = splitByDay(s)
  const start = s.planStart ?? until
  const weeks = new Map<string, Levels>()
  let levels = Object.fromEntries(IMPOSED_KEYS.map((k) => [k, IMPOSED[k].start])) as Levels
  weeks.set(mondayOf(start), levels)
  for (let monday = mondayOf(start); monday < mondayOf(until); monday = shiftDate(monday, 7)) {
    const week = Array.from({ length: 7 }, (_, i) => shiftDate(monday, i))
    const days = week.map(split)
    // Semaine entamée ou sans aucune saisie : ni montée ni descente.
    const entered = days.some((d) => d.prayerLogs.length || d.dayLogs.length)
    if (monday >= start && entered) levels = nextLevels(levels, days)
    weeks.set(shiftDate(monday, 7), levels)
  }

  // Une phase acquise ne se perd pas : 20 jours sur 30 avec toutes les prières de la phase à la mosquée.
  const phases = new Map<string, number>()
  let phase = s.phaseFloor ?? 1
  const recent: Snapshot[] = []
  for (let date = start; date <= until; date = shiftDate(date, 1)) {
    recent.push(split(date))
    if (recent.length > 30) recent.shift()
    if (phase < PHASES.length && recent.filter((d) => atMosque(d, PHASES[phase - 1].mosque)).length >= PHASE_DAYS) phase++
    phases.set(date, phase)
  }
  const phaseDays = phase < PHASES.length ? recent.filter((d) => atMosque(d, PHASES[phase - 1].mosque)).length : PHASE_DAYS

  return {
    phase,
    phaseDays,
    levels,
    at: (date: string) => ({ levels: weeks.get(mondayOf(date)) ?? levels, phase: phases.get(date) ?? phase }),
  }
}

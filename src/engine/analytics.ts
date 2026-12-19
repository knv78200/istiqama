import { CATEGORIES, PRAYER_KEYS, TRIGGERS, type Category, type Trigger } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { getDayStatus, splitByDay, type DayStatus, type Snapshot } from './dayStatus.ts'
import { PRAYER_NAMES } from './prayers.ts'

export const PERIODS = [7, 30, 90, 'tout'] as const
export type Period = (typeof PERIODS)[number]

export const SLOTS = [
  { name: 'Matin', from: 5, range: '5–12 h' },
  { name: 'Midi', from: 12, range: '12–14 h' },
  { name: 'Après-midi', from: 14, range: '14–18 h' },
  { name: 'Soir', from: 18, range: '18–22 h' },
  { name: 'Nuit', from: 22, range: '22–5 h' },
]
/** Avant 5 h, c'est encore la nuit. */
const slotIndex = (time: string) => {
  const hour = +time.slice(0, 2)
  const i = SLOTS.findLastIndex((s) => hour >= s.from)
  return i < 0 ? SLOTS.length - 1 : i
}
const weekday = (date: string) => (new Date(`${date}T12:00`).getDay() + 6) % 7
const percent = (part: number, total: number) => (total ? Math.round((part / total) * 100) : undefined)
export const MIN_SAMPLE = 7

/** Toutes les dates portant au moins une ligne, jusqu'à `today`, triées. */
const datesOf = (s: Snapshot, today: string) =>
  [...new Set([s.dayLogs, s.prayerLogs, s.objectiveLogs, s.incidents, s.urgeWins].flatMap((rows) => rows.map((r) => r.date)))]
    .filter((d) => d <= today)
    .sort()

export function analyze(s: Snapshot, today: string, period: Period) {
  const day = splitByDay(s)
  const all = datesOf(s, today)
  const from = period === 'tout' ? (all[0] ?? today) : shiftDate(today, -period + 1)
  const inPeriod = <T extends { date: string }>(rows: T[]) => rows.filter((r) => r.date >= from && r.date <= today)

  const statuses = new Map<string, DayStatus>(all.map((d) => [d, getDayStatus(d, day(d))]))
  const tracked = all.filter((d) => statuses.get(d) !== 'vide')
  // Une journée vide ne compte ni ne casse, comme pour les boucliers.
  let streak = 0
  let best = 0
  for (const d of tracked) {
    streak = statuses.get(d) === 'ecart' ? 0 : streak + 1
    best = Math.max(best, streak)
  }

  const days = tracked.filter((d) => d >= from)
  const prayers = inPeriod(s.prayerLogs)
  const incidents = inPeriod(s.incidents)
  const clean = (list: string[]) => list.filter((d) => statuses.get(d) !== 'ecart').length

  // Courbes : par jour, par semaine ou par tranche de 30 jours selon la durée.
  const span = Math.round((new Date(`${today}T12:00`).getTime() - new Date(`${from}T12:00`).getTime()) / 86_400_000) + 1
  const size = span <= 30 ? 1 : span <= 182 ? 7 : 30
  const series = Array.from({ length: Math.ceil(span / size) }, (_, i) => {
    const end = shiftDate(today, -(Math.ceil(span / size) - 1 - i) * size)
    const start = shiftDate(end, -size + 1)
    const within = (d: string) => d >= start && d <= end && d >= from
    const count = (status: DayStatus) => days.filter((d) => within(d) && statuses.get(d) === status).length
    const at = (status: string) => prayers.filter((p) => within(p.date) && p.status === status).length
    const first = start < from ? from : start
    return {
      label: `${first.slice(8)}/${first.slice(5, 7)}`,
      reussie: count('reussie'),
      partielle: count('partielle'),
      ecart: count('ecart'),
      mosquee: at('mosquee'),
      maison: at('maison'),
    }
  })

  // La journée en cours est exclue des comparaisons : elle n'est pas terminée.
  const past = days.filter((d) => d < today)
  const title = (id: number) => s.objectives.find((o) => o.id === id)?.title ?? ''
  const done = (pattern: RegExp) => (d: string) => day(d).objectiveLogs.some((l) => l.done && pattern.test(title(l.objectiveId)))
  const mosque = (keys: readonly string[]) => (d: string) => day(d).prayerLogs.some((p) => p.status === 'mosquee' && keys.includes(p.prayer))
  const habits: [string, (d: string) => boolean][] = [
    [`${PRAYER_NAMES.dhuhr} à la mosquée`, mosque(['dhuhr'])],
    ['Au moins une prière à la mosquée', mosque(PRAYER_KEYS)],
    ['Coran validé', done(/coran/i)],
    ['Istighfar atteint', done(/istighfar/i)],
  ]
  const correlations = habits.map(([name, has]) => {
    const groups = [past.filter(has), past.filter((d) => !has(d))]
    const [withIt, without] = groups.map((g) => ({ n: g.length, rate: percent(clean(g), g.length) }))
    return { name, with: withIt, without, small: withIt.n < MIN_SAMPLE || without.n < MIN_SAMPLE }
  })

  const categories = Object.fromEntries(CATEGORIES.map((c) => [c, incidents.filter((i) => i.category === c).length])) as Record<Category, number>
  const triggers = TRIGGERS.map((t) => ({ trigger: t as Trigger, n: incidents.filter((i) => i.triggers.includes(t)).length }))
    .filter((t) => t.n)
    .sort((a, b) => b.n - a.n)
  const heatmap = Array.from({ length: 7 }, () => SLOTS.map(() => 0))
  for (const i of incidents) heatmap[weekday(i.date)][slotIndex(i.time)]++

  const byPrayer = PRAYER_KEYS.map((key) => {
    const rows = prayers.filter((p) => p.prayer === key)
    const at = (status: string) => rows.filter((p) => p.status === status && !p.qada).length
    return { name: PRAYER_NAMES[key], mosquee: at('mosquee'), maison: at('maison'), retard: at('retard'), manquee: at('manquee'), qada: rows.filter((p) => p.qada).length }
  })
  // Fragile : la plus grande part de retards et de manquées, sur au moins une saisie.
  const weakness = (p: (typeof byPrayer)[number]) => (p.retard + p.manquee + p.qada) / Math.max(1, p.mosquee + p.maison + p.retard + p.manquee + p.qada)
  const weakest = byPrayer.filter((p) => weakness(p) > 0).sort((a, b) => weakness(b) - weakness(a))[0]

  const logs = inPeriod(s.objectiveLogs)
  const of = (match: (o: Snapshot['objectives'][number]) => boolean) => {
    const ids = new Set(s.objectives.filter(match).map((o) => o.id))
    return logs.filter((l) => ids.has(l.objectiveId))
  }
  const sum = (rows: typeof logs) => rows.reduce((n, l) => n + (l.count ?? 0), 0)
  // Avant le plan : compteurs d’objectifs ; depuis : lignes du jour.
  const daily = inPeriod(s.dayLogs)
  const istighfar = sum(of((o) => /istighfar/i.test(o.title))) + daily.reduce((n, d) => n + (d.istighfar ?? 0), 0)
  const shields = of((o) => o.group === 'bouclier')
  const activeShields = s.objectives.filter((o) => o.group === 'bouclier' && o.active).length
  const habitTotals = {
    istighfar,
    istighfarPerDay: days.length ? Math.round(istighfar / days.length) : 0,
    pages: sum(of((o) => o.unit === 'page')) + daily.reduce((n, d) => n + (d.coran ?? 0), 0),
    shieldRate: percent(Math.min(shields.filter((l) => l.done).length, activeShields * days.length), activeShields * days.length),
  }

  return {
    byPrayer,
    weakest: weakest?.name,
    habitTotals,
    mosque: prayers.filter((p) => p.status === 'mosquee').length,
    prayerCount: prayers.length,
    from,
    tracked: days.length,
    cleanRate: percent(clean(days), days.length),
    streak,
    best,
    urgeWins: inPeriod(s.urgeWins).length,
    mosqueRate: percent(prayers.filter((p) => p.status === 'mosquee').length, prayers.length),
    series,
    correlations,
    categories,
    triggers,
    heatmap,
  }
}

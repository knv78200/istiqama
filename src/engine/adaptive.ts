import type { Objective, Rows, Trigger } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { getDayStatus, type Snapshot } from './dayStatus.ts'
import { PRAYER_NAMES } from './prayers.ts'

export const TIERS = [100, 300, 500, 1000]
export const WINDOW_DAYS = 14

/** Reprise douce : lendemain d'un écart (48 h si la reprise n'est pas réussie) ou après deux journées partielles. */
export function isSoftDay(date: string, s: Snapshot) {
  const [first, second] = [1, 2].map((n) => getDayStatus(shiftDate(date, -n), s))
  return first === 'ecart' || (second === 'ecart' && first !== 'reussie') || (first === 'partielle' && second === 'partielle')
}

export const softTarget = (target: number) => TIERS.findLast((t) => t < target) ?? Math.ceil(target / 2)

/** Un objectif à durée limitée n'apparaît que sur sa période. */
export const isLive = (o: Objective, date: string) => !o.until || (date >= o.createdOn && date <= o.until)

export type Draft = Pick<Objective, 'title' | 'group' | 'until'>
export type Proposal = { id: string; why: string; ignoreDays: number } & (
  | { kind: 'target'; objective: Objective; target: number }
  | { kind: 'objective'; draft: Draft }
)

function istighfar(today: string, s: Snapshot): Proposal | undefined {
  const objective = s.objectives.find((o) => o.active && o.target && /istighfar/i.test(o.title))
  if (!objective) return
  // Seuls comptent les jours renseignés depuis le dernier changement de cible.
  const days = Array.from({ length: WINDOW_DAYS }, (_, i) => shiftDate(today, -i - 1))
    .filter((d) => d >= (objective.targetSince ?? '') && getDayStatus(d, s) !== 'vide')
    .slice(0, 5)
  if (days.length < 5) return
  const done = days.filter((d) => s.objectiveLogs.some((l) => l.date === d && l.objectiveId === objective.id && l.done)).length
  const current = objective.target!
  const target = done >= 4 ? TIERS.find((t) => t > current) : done <= 2 ? TIERS.findLast((t) => t < current) : undefined
  if (!target) return
  const why = `Objectif atteint ${done} jours sur 5 : ${target > current ? 'un palier de plus' : 'un palier plus léger'}.`
  return { id: 'istighfar', kind: 'target', objective, target, why, ignoreDays: 7 }
}

function mosque(today: string, s: Snapshot): Proposal | undefined {
  const from = shiftDate(today, -WINDOW_DAYS)
  const atHome = (prayer: Rows['prayerLogs']['prayer']) =>
    s.prayerLogs.filter((p) => p.prayer === prayer && p.status === 'maison' && p.date >= from && p.date < today).length
  // Les prières de journée d'abord ; Icha et Fajr, plus exigeantes, ensuite.
  for (const group of [['dhuhr', 'asr', 'maghrib'], ['isha', 'fajr']] as const) {
    const [prayer] = group.filter((p) => atHome(p) >= 3).sort((a, b) => atHome(b) - atHome(a))
    if (!prayer || s.prayerLogs.some((p) => p.date === today && p.prayer === prayer)) continue
    return {
      id: `mosquee:${prayer}`,
      kind: 'objective',
      draft: { title: `Viser ${PRAYER_NAMES[prayer]} à la mosquée`, group: 'progressif', until: today },
      why: `${PRAYER_NAMES[prayer]} priée ${atHome(prayer)} fois à la maison en 14 jours.`,
      ignoreDays: 1,
    }
  }
}

const PREVENTION: Record<Trigger, [title: string, cause: string]> = {
  ecran: ['Pause sans téléphone 15 min', 'au scroll'],
  ennui: ['Sortir marcher 10 min', 'à l’ennui'],
  fatigue: ['Se coucher 30 min plus tôt', 'à la fatigue'],
  stress: ['Faire 5 min de dhikr au calme', 'au stress'],
  solitude: ['Appeler ou voir un proche', 'à la solitude'],
  soir: ['Téléphone hors de la chambre le soir', 'aux soirées tardives'],
}
const SLOTS = [
  { name: 'le matin', from: 5, to: 12 },
  { name: 'l’après-midi', from: 12, to: 18 },
  { name: 'en soirée', from: 18, to: 22 },
  { name: 'la nuit', from: 22, to: 29 },
]
const hourOf = (time: string) => (+time.slice(0, 2) < 5 ? +time.slice(0, 2) + 24 : +time.slice(0, 2))
const slotOf = (time: string) => SLOTS.find((s) => hourOf(time) >= s.from && hourOf(time) < s.to)!

/** Créneau de deux heures à partir du premier écart du groupe. */
const windowOf = (rows: Rows['incidents'][]) => {
  const start = Math.min(...rows.map((i) => hourOf(i.time)))
  return `entre ${start % 24} h et ${(start + 2) % 24} h`
}
/** Le plus grand sous-groupe d'au moins deux écarts dans la même tranche horaire. */
const sameSlot = (rows: Rows['incidents'][]) =>
  SLOTS.map((slot) => rows.filter((i) => slotOf(i.time) === slot))
    .filter((group) => group.length >= 2)
    .sort((a, b) => b.length - a.length)[0]

function prevention(today: string, s: Snapshot): Proposal | undefined {
  const from = shiftDate(today, -WINDOW_DAYS + 1)
  const recent = s.incidents.filter((i) => i.date >= from && i.date <= today)
  const exists = (title: string) => s.objectives.some((o) => o.active && isLive(o, today) && o.title.startsWith(title))
  const byTrigger = (Object.keys(PREVENTION) as Trigger[])
    .map((t) => ({ t, rows: recent.filter((i) => i.triggers.includes(t)) }))
    .filter(({ t, rows }) => rows.length >= 2 && !exists(PREVENTION[t][0]))
    .sort((a, b) => b.rows.length - a.rows.length)[0]

  if (byTrigger) {
    const { t, rows } = byTrigger
    const [title, cause] = PREVENTION[t]
    const group = sameSlot(rows)
    return {
      id: `prevention:${t}`,
      kind: 'objective',
      draft: { title: group ? `${title} ${windowOf(group)}` : title, group: 'bouclier' },
      why: `${rows.length} écarts récents liés ${cause}${group ? `, surtout ${slotOf(group[0].time).name}` : ''}.`,
      ignoreDays: 7,
    }
  }
  const group = sameSlot(recent)
  const title = 'Prévoir une activité'
  if (!group || exists(title)) return
  return {
    id: 'prevention:horaire',
    kind: 'objective',
    draft: { title: `${title} ${windowOf(group)}`, group: 'bouclier' },
    why: `${group.length} écarts récents ${slotOf(group[0].time).name}.`,
    ignoreDays: 7,
  }
}

/** `s` doit couvrir au moins les 14 derniers jours ; rien de plus ancien n'est lu. */
export function getProposals(today: string, s: Snapshot, dismissed: { id: string; until: string }[] = []): Proposal[] {
  // En reprise douce, on n'ajoute pas d'effort : seule la prévention reste proposée.
  const found = isSoftDay(today, s) ? [prevention(today, s)] : [istighfar(today, s), mosque(today, s), prevention(today, s)]
  return found.filter((p): p is Proposal => !!p && !dismissed.some((d) => d.id === p.id && d.until >= today))
}

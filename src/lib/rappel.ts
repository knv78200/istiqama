// Lit le fichier « Exporter » de l'ancienne application « rappel ». Tout est vérifié avant d'écrire.
import { PRAYER_KEYS, TRIGGERS, type Rows, type Trigger } from '../db/schema.ts'
import { localDate, localTime } from './date.ts'

type Data = {
  start?: string
  phase?: number
  prayerLogs: Rows['prayerLogs'][]
  days: Omit<Rows['dayLogs'], 'note' | 'intention'>[]
  falls: { date: string; time: string }[]
  urges: { date: string; time: string; note?: string; triggers: Trigger[] }[]
  protection: string[]
}

const isDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
const count = (v: unknown) => (Number.isSafeInteger(v) && (v as number) > 0 ? (v as number) : 0)
const REASONS: Record<string, Trigger> = { Solitude: 'solitude', Fatigue: 'fatigue', Ennui: 'ennui', Stress: 'stress' }
// `t` est un horodatage absolu : on le relit dans le fuseau de l'appareil.
const timeOf = (t: unknown) => {
  const d = new Date(String(t))
  return Number.isNaN(d.getTime()) ? undefined : { date: localDate(d), time: localTime(d) }
}

export function parseRappel(json: string): Data {
  const fail = () => {
    throw new Error('Sauvegarde refusée : ce n’est pas un export de « rappel ».')
  }
  let file
  try {
    file = JSON.parse(json)
  } catch {
    return fail()
  }
  if (!file || typeof file.days !== 'object' || !file.days || !Array.isArray(file.falls)) return fail()

  const data: Data = { start: isDate(file.start) ? file.start : undefined, phase: [2, 3].includes(file.phase) ? file.phase : undefined, prayerLogs: [], days: [], falls: [], urges: [], protection: [] }
  for (const [date, day] of Object.entries<any>(file.days)) {
    if (!isDate(date) || !day) continue
    PRAYER_KEYS.forEach((prayer, i) => {
      const value = day.p?.[i]
      if (value === 1 || value === 2) data.prayerLogs.push({ date, prayer, status: value === 2 ? 'mosquee' : 'maison' })
    })
    const [coran, tasbih] = [count(day.q), Math.min(5, count(day.ts))]
    if (coran || tasbih || day.am || day.pm) data.days.push({ date, ...(coran && { coran }), ...(tasbih && { tasbih }), ...(day.am && { am: true }), ...(day.pm && { pm: true }) })
  }
  for (const fall of file.falls) {
    const at = timeOf(fall?.t)
    if (at && isDate(fall.d)) data.falls.push({ date: fall.d, time: at.time })
  }
  for (const urge of Array.isArray(file.urges) ? file.urges : []) {
    const at = timeOf(urge?.t)
    if (!at || !urge.held) continue
    const trigger = REASONS[urge.why]
    const note = [urge.why, urge.note].filter((x) => typeof x === 'string' && x).join(' — ')
    data.urges.push({ date: isDate(urge.d) ? urge.d : at.date, time: at.time, ...(note && { note }), triggers: trigger && TRIGGERS.includes(trigger) ? [trigger] : [] })
  }
  data.protection = Object.entries(file.bl ?? {}).filter(([, v]) => v).map(([k]) => k)
  return data
}

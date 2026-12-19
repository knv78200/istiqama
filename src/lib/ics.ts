import type { PrayerKey, PrayerPrefs } from '../db/schema.ts'
import { PRAYER_KEYS } from '../db/schema.ts'
import { PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { addDays, localDate, localTime } from './date.ts'

/** Minutes avant la prière ; une prière absente n'a pas d'événement. */
export type Reminders = Partial<Record<PrayerKey, number>>
export const DEFAULT_REMINDERS: Reminders = { fajr: 10, dhuhr: 10, isha: 10 }

const pad = (n: number) => String(n).padStart(2, '0')
// Heure « flottante » (sans Z) : l'agenda l'affiche telle quelle, comme le reste de l'application.
const floating = (d: Date) => `${localDate(d).replaceAll('-', '')}T${localTime(d).replace(':', '')}00`
// Seule exception à la règle « pas d'UTC » : la norme iCalendar impose DTSTAMP en UTC.
const stamp = (d: Date) =>
  `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`

export const EXTRA_NAMES = { adhkar: 'Adhkar du matin et du soir', risk: 'Heure à risque', bed: 'Heure du coucher' }
export type Extras = { kinds: (keyof typeof EXTRA_NAMES)[]; riskTime?: string; bedAt?: (date: string) => string }

export function buildIcs(prefs: PrayerPrefs, reminders: Reminders, days: number, now = new Date(), extras?: Extras): string {
  const events: string[] = []
  for (let i = 0; i < days; i++) {
    const day = addDays(now, i)
    const times = prayerTimes(day, prefs)
    for (const key of PRAYER_KEYS) {
      const lead = reminders[key]
      if (lead === undefined || times[key] < now) continue
      const name = `${PRAYER_NAMES[key]} (${localTime(times[key])})`
      events.push(
        'BEGIN:VEVENT',
        `UID:${localDate(day)}-${key}@istiqama`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${floating(times[key])}`,
        'DURATION:PT15M',
        `SUMMARY:Prière ${name}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${name}`,
        `TRIGGER:-PT${lead}M`,
        'END:VALARM',
        'END:VEVENT',
      )
    }
  }
  // Rappels sans alarme préalable, aux titres neutres : un agenda se lit par-dessus l'épaule.
  for (let i = 0; extras && i < days; i++) {
    const day = addDays(now, i)
    const date = localDate(day)
    const at = (time: string) => new Date(day.getFullYear(), day.getMonth(), day.getDate(), Number(time.slice(0, 2)), Number(time.slice(3)))
    const times = prayerTimes(day, prefs)
    const later = (d: Date) => new Date(d.getTime() + 20 * 60000)
    const rows: [string, Date, string][] = []
    if (extras.kinds.includes('adhkar')) rows.push(['adhkar-am', later(times.fajr), 'Adhkar du matin'], ['adhkar-pm', later(times.asr), 'Adhkar du soir'])
    if (extras.kinds.includes('risk')) rows.push(['risque', at(extras.riskTime ?? '16:45'), 'Moment pour un dhikr'])
    if (extras.kinds.includes('bed') && extras.bedAt) rows.push(['coucher', at(extras.bedAt(date)), 'Au lit, téléphone hors de la chambre'])
    for (const [id, start, name] of rows) {
      if (start < now) continue
      events.push(
        'BEGIN:VEVENT',
        `UID:${date}-${id}@istiqama`,
        `DTSTAMP:${stamp(now)}`,
        `DTSTART:${floating(start)}`,
        'DURATION:PT10M',
        `SUMMARY:${name}`,
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${name}`,
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
      )
    }
  }
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Istiqama//FR', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}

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

export function buildIcs(prefs: PrayerPrefs, reminders: Reminders, days: number, now = new Date()): string {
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
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Istiqama//FR', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].join('\r\n')
}

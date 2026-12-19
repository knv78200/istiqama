import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes } from 'adhan'
import { PRAYER_KEYS, type PrayerKey, type PrayerPrefs } from '../db/schema.ts'
import { localDate } from '../lib/date.ts'

export const PRAYER_NAMES: Record<PrayerKey, string> = { fajr: 'Fajr', dhuhr: 'Dhor', asr: 'Asr', maghrib: 'Maghrib', isha: 'Icha' }

export const METHOD_NAMES: Record<PrayerPrefs['method'], string> = { uoif: 'UOIF (12°)', mwl: 'Ligue islamique mondiale (18° / 17°)' }

export const DEFAULT_PREFS: PrayerPrefs = {
  method: 'uoif',
  latitude: 48.9908,
  longitude: 1.7172,
  place: 'Mantes-la-Jolie',
  adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
}

/** Horaires du jour civil local de `day`, affichés dans le fuseau de l'appareil. */
export function prayerTimes(day: Date, prefs: PrayerPrefs): Record<PrayerKey, Date> {
  const params = prefs.method === 'mwl' ? CalculationMethod.MuslimWorldLeague() : new CalculationParameters('Other', 12, 12)
  Object.assign(params.adjustments, prefs.adjustments)
  const times = new PrayerTimes(new Coordinates(prefs.latitude, prefs.longitude), day, params)
  return Object.fromEntries(PRAYER_KEYS.map((k) => [k, times[k]])) as Record<PrayerKey, Date>
}

/** Prière dont le temps court, avec sa date et sa fin. Fajr finit au lever du soleil, Icha au Fajr suivant. */
export function currentPrayer(now: Date, prefs: PrayerPrefs): { key: PrayerKey; date: string; end: Date } | undefined {
  const at = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset)
  const today = prayerTimes(at(0), prefs)
  if (now < today.fajr) return { key: 'isha', date: localDate(at(-1)), end: today.fajr }
  const key = PRAYER_KEYS.findLast((k) => today[k] <= now)!
  const { sunrise } = new PrayerTimes(new Coordinates(prefs.latitude, prefs.longitude), at(0), CalculationMethod.MuslimWorldLeague())
  const end = key === 'fajr' ? sunrise : key === 'isha' ? prayerTimes(at(1), prefs).fajr : today[PRAYER_KEYS[PRAYER_KEYS.indexOf(key) + 1]]
  return now < end ? { key, date: localDate(at(0)), end } : undefined
}

export function nextPrayer(now: Date, prefs: PrayerPrefs): { key: PrayerKey; at: Date } {
  // Hier couvre une Icha qui, l'été, peut tomber après minuit.
  for (const offset of [-1, 0, 1]) {
    const times = prayerTimes(new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset), prefs)
    const key = PRAYER_KEYS.find((k) => times[k] > now)
    if (key) return { key, at: times[key] }
  }
  throw new Error('Aucune prière calculable pour ce lieu.')
}

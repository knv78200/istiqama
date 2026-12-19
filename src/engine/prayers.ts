import { CalculationMethod, CalculationParameters, Coordinates, PrayerTimes } from 'adhan'
import { PRAYER_KEYS, type PrayerKey, type PrayerPrefs } from '../db/schema.ts'
import horaires from '../data/horaires.json' with { type: 'json' }
import { localDate } from '../lib/date.ts'

export const PRAYER_NAMES: Record<PrayerKey, string> = { fajr: 'Fajr', dhuhr: 'Dhor', asr: 'Asr', maghrib: 'Maghrib', isha: 'Icha' }

export const METHOD_NAMES: Record<PrayerPrefs['method'], string> = { mosquee: 'Ma mosquée (calendrier Mawaqit)', uoif: 'UOIF (12°)', mwl: 'Ligue islamique mondiale (18° / 17°)' }

export const DEFAULT_PREFS: PrayerPrefs = {
  method: 'mosquee',
  latitude: 48.9908,
  longitude: 1.7172,
  place: 'Mantes-la-Jolie',
  adjustments: { fajr: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
}

export const MOSQUE = 'Mosquée Othmane'

const lastSunday = (year: number, month: number) => {
  const d = new Date(year, month + 1, 0)
  return d.getDate() - d.getDay()
}
// Heure d'été européenne : du dernier dimanche de mars au dernier dimanche d'octobre.
const summer = (year: number, month: number, day: number) => {
  const key = month * 100 + day
  return key >= 200 + lastSunday(year, 2) && key < 900 + lastSunday(year, 9)
}

/** Adhan, iqama et lever du soleil d'après le calendrier de la mosquée. */
export function mosqueDay(day: Date) {
  const [y, m, d] = [day.getFullYear(), day.getMonth(), day.getDate()]
  // Le calendrier porte les changements d'heure de son année : on recale les jours où une autre année diffère.
  const shift = (Number(summer(y, m, d)) - Number(summer(horaires.annee, m, d))) * 60
  const at = (time: string, plus = 0) => new Date(y, m, d, Number(time.slice(0, 2)), Number(time.slice(3)) + plus)
  const row = (horaires.calendar[m] as Record<string, string[]>)[d]
  const iq = (horaires.iqama[m] as Record<string, string[]>)[d]
  const adhan = Object.fromEntries(PRAYER_KEYS.map((k, i) => [k, at(row[i ? i + 1 : 0], shift)])) as Record<PrayerKey, Date>
  const iqama = Object.fromEntries(
    PRAYER_KEYS.map((k, i) => [k, iq[i].startsWith('+') ? new Date(adhan[k].getTime() + Number(iq[i]) * 60000) : at(iq[i], shift)]),
  ) as Record<PrayerKey, Date>
  // Le vendredi, la prière de Jumua remplace Dhor, à heure fixe.
  if (day.getDay() === 5) iqama.dhuhr = at(horaires.jumua)
  return { adhan, iqama, sunrise: at(row[1], shift) }
}

const adjusted = (times: Record<PrayerKey, Date>, prefs: PrayerPrefs) =>
  Object.fromEntries(PRAYER_KEYS.map((k) => [k, new Date(times[k].getTime() + prefs.adjustments[k] * 60000)])) as Record<PrayerKey, Date>

/** Heures d'iqama : connues seulement avec le calendrier de la mosquée. */
export const iqamaTimes = (day: Date, prefs: PrayerPrefs) => (prefs.method === 'mosquee' ? adjusted(mosqueDay(day).iqama, prefs) : undefined)

/** Horaires du jour civil local de `day`, affichés dans le fuseau de l'appareil. */
export function prayerTimes(day: Date, prefs: PrayerPrefs): Record<PrayerKey, Date> {
  if (prefs.method === 'mosquee') return adjusted(mosqueDay(day).adhan, prefs)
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
  const { sunrise } =
    prefs.method === 'mosquee' ? mosqueDay(at(0)) : new PrayerTimes(new Coordinates(prefs.latitude, prefs.longitude), at(0), CalculationMethod.MuslimWorldLeague())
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

// Toutes les dates sont locales (fuseau de l'appareil). Ne jamais utiliser toISOString() : c'est de l'UTC.
const pad = (n: number) => String(n).padStart(2, '0')

export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function localDateTime(d = new Date()): string {
  return `${localDate(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export const localTime = (d = new Date()) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

export const addDays = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)

/** Une heure « dans le futur » désigne forcément la veille au soir. */
export const dateOfPastTime = (time: string, now = new Date()) => localDate(time > localTime(now) ? addDays(now, -1) : now)

/** Vrai sans export, ou si le dernier date de plus de 7 jours civils. */
export const isBackupStale = (lastBackupAt: string | undefined, now = new Date()) =>
  !lastBackupAt || lastBackupAt.slice(0, 10) < localDate(addDays(now, -7))

/** `month` de 0 à 11 (débordement accepté). `lead` : cases vides avant le 1er, semaine commençant lundi. */
export function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1)
  const length = new Date(year, month + 1, 0).getDate()
  return { first, lead: (first.getDay() + 6) % 7, days: Array.from({ length }, (_, i) => localDate(addDays(first, i))) }
}

export const shiftDate = (date: string, days: number) => localDate(addDays(new Date(`${date}T12:00`), days))

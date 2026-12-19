import { addDays } from './date.ts'

// Calendrier Umm al-Qura fourni par le navigateur, hors-ligne. L'observation locale peut différer : d'où le décalage.
const format = (d: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('fr-FR-u-ca-islamic-umalqura', options).format(d)

export const hijriDate = (d: Date, offset = 0) => format(addDays(d, offset), { day: 'numeric', month: 'long', year: 'numeric' })

/** Les deux mois hégiriens couverts par un mois civil. */
export function hijriMonths(first: Date, offset = 0) {
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0)
  const [a, b] = [first, last].map((d) => format(addDays(d, offset), { month: 'long', year: 'numeric' }))
  return a === b ? a : `${a} – ${b}`
}

const numeric = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' })

/** Premier jour du prochain Ramadan selon le calendrier Umm al-Qura (l'observation peut différer). */
export function nextRamadan(from: Date, offset = 0) {
  for (let i = 0; i < 400; i++) {
    const date = addDays(from, i)
    const parts = numeric.formatToParts(addDays(date, offset))
    const value = (type: string) => Number(parts.find((p) => p.type === type)?.value)
    if (value('month') === 9 && value('day') === 1) return { date, days: i }
  }
}

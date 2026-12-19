import { CONTENT } from '../data/content.ts'

export const listFr = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items.at(-1)}`)
export const byRef = (start: string) => CONTENT.textes.find((t) => t.r.startsWith(start))!

// En mode discret, rien à l'écran d'accueil ne doit évoquer le sujet.
const REVEALING = ['Coran 24:30', 'Coran 17:32', 'Bukhari 660,', 'Bukhari 6474', 'Bukhari 5066']

/** Un texte par jour ; le pas de 2 fait défiler toute la liste (nombre impair d'entrées). */
export function quoteOfDay(date: string, discreet: boolean) {
  const list = discreet ? CONTENT.textes.filter((t) => !REVEALING.some((r) => t.r.startsWith(r))) : CONTENT.textes
  const day = Math.round(new Date(`${date}T12:00`).getTime() / 864e5)
  return list[(day * 2) % list.length]
}

/** Coucher conseillé : on avance de 15 minutes par semaine jusqu'au but. Heures « HH:MM » du soir. */
export function bedtime(planStart: string, date: string, from = '23:30', goal = '22:30') {
  const minutes = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3))
  const weeks = Math.max(0, Math.floor((new Date(`${date}T12:00`).getTime() - new Date(`${planStart}T12:00`).getTime()) / (7 * 864e5)))
  const m = Math.max(minutes(goal), minutes(from) - 15 * weeks)
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
}

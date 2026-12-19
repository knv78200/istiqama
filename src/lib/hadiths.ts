import data from '../data/hadiths.json'
import type { Hadith, Mood } from '../types/hadith.ts'

// Conformité assurée par `npm run validate:hadiths` et les tests.
export const HADITHS = data as Hadith[]

export const MOOD_NAMES: Record<Mood, string> = {
  consolation: 'Consolation',
  repentir: 'Repentir',
  espoir: 'Espoir',
  lutte: 'Lutte',
  priere_groupe: 'Prière en groupe',
  constance: 'Constance',
}

/** Les textes vérifiés passent devant : les emplacements réservés disparaissent des tirages dès le premier import. */
const preferVerified = (list: Hadith[]) => {
  const verified = list.filter((h) => !h.a_verifier)
  return verified.length ? verified : list
}

/** Les règles d'étiquette et de fiqh restent consultables, mais ne sont pas proposées d'office. */
export const supportive = (h: Hadith) => h.pertinence !== 'etiquette_fiqh'

/** Un texte qui commence au milieu d'une phrase n'a pas sa place à la une. */
export const TAG_NAMES: Record<string, string> = {
  consolation: 'Consolation',
  repentir: 'Repentir',
  espoir: 'Espoir',
  lutte: 'Lutte',
  priere_groupe: 'Prière en groupe',
  fajr_icha: 'Fajr et Icha',
  baisser_regard: 'Baisser le regard',
  dhikr: 'Dhikr',
  coran: 'Coran',
  constance: 'Constance',
  mosquee: 'Mosquée',
}
const RANK = { soutien: 0, exhortation: 1, etiquette_fiqh: 2 }
export const byRelevance = (a: Hadith, b: Hadith) => RANK[a.pertinence ?? 'soutien'] - RANK[b.pertinence ?? 'soutien']

const complete = (h: Hadith) => !/^(«\s*)?(certes le premier|et |mais |puis )/i.test(h.texte_fr)

export function dailyHadith(date: string, list = HADITHS): Hadith | undefined {
  const verified = preferVerified(list.filter(supportive))
  const chosen = verified.filter(complete)
  const pool = chosen.length ? chosen : verified
  const day = Math.round((new Date(`${date}T12:00`).getTime() - new Date(2020, 0, 1, 12).getTime()) / 86_400_000)
  return pool[((day % pool.length) + pool.length) % pool.length]
}

const URGE: string[] = ['lutte', 'espoir', 'repentir', 'baisser_regard']
export function urgePool(list = HADITHS) {
  const pool = preferVerified(list.filter(supportive))
  const short = pool.filter((h) => h.short_for_urge)
  const themed = short.length ? short : pool.filter((h) => URGE.includes(h.mood) || h.tags.some((t) => URGE.includes(t)))
  return themed.length ? themed : pool
}

/** Tirage évitant de redonner le même texte deux fois de suite. */
export function pickRandom(list: Hadith[], previous?: string): Hadith | undefined {
  const others = list.filter((h) => h.id !== previous)
  const pool = others.length ? others : list
  return pool[Math.floor(Math.random() * pool.length)]
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', "'").toLowerCase()

const folded = new WeakMap<Hadith, string>()
const haystack = (h: Hadith) => folded.get(h) ?? folded.set(h, fold(`${h.titre_court} ${h.texte_fr} ${h.reference} ${h.recueil}`)).get(h)!

export function searchHadiths(list: Hadith[], query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter((h) => words.every((w) => haystack(h).includes(w)))
}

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

export const cleanReference = (h: Hadith) => h.reference.replace(/\s*—\s*source.*$/i, '')

/** Un texte qui commence au milieu d'une phrase n'a pas sa place à la une. */
const complete = (h: Hadith) => !/^(«\s*)?(certes le premier|et |mais |puis )/i.test(h.texte_fr)

export function dailyHadith(date: string, list = HADITHS): Hadith | undefined {
  const verified = preferVerified(list)
  const chosen = verified.filter(complete)
  const pool = chosen.length ? chosen : verified
  const day = Math.round((new Date(`${date}T12:00`).getTime() - new Date(2020, 0, 1, 12).getTime()) / 86_400_000)
  return pool[((day % pool.length) + pool.length) % pool.length]
}

const URGE: string[] = ['lutte', 'espoir', 'repentir']
export function urgePool(list = HADITHS) {
  const pool = preferVerified(list)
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

export function searchHadiths(list: Hadith[], query: string) {
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return list
  return list.filter((h) => {
    const haystack = fold(`${h.titre_court} ${h.texte_fr} ${h.reference} ${h.recueil}`)
    return words.every((w) => haystack.includes(w))
  })
}

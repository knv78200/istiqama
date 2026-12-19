import { expect, test } from 'vitest'
import { hadithErrors, PLACEHOLDER, type Hadith } from '../types/hadith.ts'
import { dailyHadith, HADITHS, searchHadiths, urgePool } from './hadiths.ts'

const fake = (id: string, patch: Partial<Hadith> = {}): Hadith => ({
  id,
  recueil: 'Muslim',
  reference: 'ref de test',
  chapitre: 'test',
  titre_court: `Titre ${id}`,
  texte_fr: `Texte d’essai élevé ${id}`,
  categorie_principale: 'test',
  tags: [],
  mood: 'constance',
  short_for_urge: false,
  a_verifier: false,
  ...patch,
})

test('le fichier livré est conforme et ne contient que des emplacements à vérifier', () => {
  expect(hadithErrors(HADITHS)).toEqual([])
  for (const h of HADITHS.filter((x) => x.texte_fr.startsWith(PLACEHOLDER))) expect(h.a_verifier).toBe(true)
})

test('le schéma refuse les entrées douteuses', () => {
  const refused: unknown[] = [
    {},
    [fake('a'), fake('a', { texte_fr: 'autre' })],
    [fake('a'), fake('b', { texte_fr: fake('a').texte_fr })],
    [{ ...fake('a'), recueil: 'Inconnu' }],
    [fake('a', { reference: ' ' })],
    [{ ...fake('a'), extra: 1 }],
    [fake('a', { reference: PLACEHOLDER })],
  ]
  for (const data of refused) expect(hadithErrors(data).length, JSON.stringify(data)).toBeGreaterThan(0)
})

test('hadith du jour : stable sur la date, et il avance chaque jour', () => {
  const list = [fake('a'), fake('b'), fake('c')]
  expect(dailyHadith('2026-12-19', list)).toBe(dailyHadith('2026-12-19', list))
  expect(new Set(['2026-03-28', '2026-03-29', '2026-03-30'].map((d) => dailyHadith(d, list)!.id)).size).toBe(3)
})

test('les textes vérifiés passent devant et le Sursaut prend les courts', () => {
  const list = [fake('a', { a_verifier: true, short_for_urge: true }), fake('b'), fake('c', { mood: 'espoir' })]
  expect(dailyHadith('2026-12-19', list)!.a_verifier).toBe(false)
  expect(urgePool(list).map((h) => h.id)).toEqual(['c'])
  expect(urgePool([...list, fake('d', { short_for_urge: true })]).map((h) => h.id)).toEqual(['d'])
})

test('la recherche ignore accents, casse et apostrophes', () => {
  expect(searchHadiths([fake('a')], "D'ESSAI eleve")).toHaveLength(1)
  expect(searchHadiths([fake('a')], 'eleve titre')).toHaveLength(1)
  expect(searchHadiths([fake('a')], 'absent')).toHaveLength(0)
})

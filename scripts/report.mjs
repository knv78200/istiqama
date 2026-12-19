import { hadithErrors } from '../src/types/hadith.ts'

/** Affiche les erreurs ou le bilan ; renvoie true si le fichier est conforme. */
export function report(data, name) {
  const errors = hadithErrors(data)
  if (errors.length) {
    console.error(`${name} : ${errors.length} problème(s)`)
    for (const error of errors) console.error(`  - ${error}`)
    return false
  }
  console.log(`${name} : ${data.length} hadith(s), dont ${data.filter((h) => h.a_verifier).length} à vérifier`)
  for (const [title, key] of [['Par recueil', 'recueil'], ['Par besoin', 'mood'], ['Par thème', 'categorie_principale']]) {
    console.log(`\n${title}`)
    const counts = Object.groupBy(data, (h) => h[key])
    for (const [value, rows] of Object.entries(counts)) console.log(`  ${value} : ${rows.length}`)
  }
  return true
}

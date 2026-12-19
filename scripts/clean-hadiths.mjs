// Nettoyage idempotent : références, typographie et classement. Aucun mot d'un texte n'est changé.
// Usage : node scripts/clean-hadiths.mjs [fichier.json]
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { CLASSEMENT } from './classement.mjs'
import { report } from './report.mjs'

const SITE = 'https://www.hadithdujour.com'

export function typography(s) {
  return s
    .replaceAll("'", '’')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/(?<![\s?!;])[ \u00a0\u202f]*(?=[?!;])/g, '\u202f')
    .replace(/[ \u00a0]*:(?!\d|\/)/g, '\u00a0:')
    .replace(/«[ \u00a0]*/g, '«\u00a0')
    .replace(/[ \u00a0]*»/g, '\u00a0»')
    .trim()
}

/** Ne réécrit que les formes reconnues ; une référence inhabituelle est conservée telle quelle. */
export function cleanReference(reference) {
  const bare = reference.replace(/\s*—\s*source\b.*$/i, '').trim()
  const m = /^Rapporté par (?:l’imam |l'imam )?(?:Al )?Boukhari(?: dans son sahih)? n°(\d+)(?: et Mouslim(?: dans son Sahih)? n°(\d+))?( et les mots sont ceux de Mouslim)?$/i.exec(bare)
  if (m) return `Sahih al-Bukhari n°\u00a0${m[1]}${m[2] ? ` · Muslim n°\u00a0${m[2]}` : ''}${m[3] ? ' (termes de Muslim)' : ''}`
  const muslim = /^Rapporté par (?:l’imam |l'imam )?Mouslim dans son Sahih n°(\d+)$/i.exec(bare)
  return muslim ? `Sahih Muslim n°\u00a0${muslim[1]}` : bare
}

export function clean(h) {
  const source_url = h.source_url ?? (/hadithdujour\.com/i.test(h.reference) ? SITE : undefined)
  const [pertinence, mood, tags] = CLASSEMENT[h.id] ?? [h.pertinence ?? 'soutien', h.mood, h.tags]
  return {
    ...h,
    reference: cleanReference(h.reference),
    ...(source_url && { source_url }),
    titre_court: typography(h.titre_court),
    texte_fr: h.texte_fr.split('\n').map(typography).join('\n'),
    pertinence,
    mood,
    tags,
    // Hors classement manuel, seuls les textes de soutien courts vont au « Rappel urgent ».
    short_for_urge: (CLASSEMENT[h.id] ? pertinence !== 'etiquette_fiqh' : pertinence === 'soutien') && h.texte_fr.length <= 400 && tags.some((t) => ['lutte', 'espoir', 'repentir', 'baisser_regard'].includes(t)),
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? fileURLToPath(new URL('../src/data/hadiths.json', import.meta.url))
  const data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, '')).map(clean)
  if (report(data, 'nettoyé')) {
    writeFileSync(`${file}.tmp`, JSON.stringify(data, null, 2) + '\n')
    renameSync(`${file}.tmp`, file)
  } else process.exitCode = 1
}

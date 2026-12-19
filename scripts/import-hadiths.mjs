// Fusionne un fichier vérifié dans src/data/hadiths.json : même id = remplacé, sinon ajouté.
import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { fileURLToPath } from 'node:url'
import { hadithErrors, PLACEHOLDER } from '../src/types/hadith.ts'
import { report } from './report.mjs'

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    'retirer-placeholders': { type: 'boolean' },
    cible: { type: 'string', default: fileURLToPath(new URL('../src/data/hadiths.json', import.meta.url)) },
  },
})
const read = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))

try {
  if (positionals.length !== 1) throw new Error('usage : npm run import:hadiths -- fichier.json [--retirer-placeholders]')
  const incoming = read(positionals[0])
  const invalid = hadithErrors(incoming)
  if (invalid.length) throw new Error(`fichier refusé :\n  - ${invalid.join('\n  - ')}`)

  let current = read(values.cible)
  if (values['retirer-placeholders']) current = current.filter((h) => !h.texte_fr.startsWith(PLACEHOLDER))
  const merged = new Map(current.map((h) => [h.id, h]))
  const added = incoming.filter((h) => !merged.has(h.id)).length
  for (const h of incoming) merged.set(h.id, h)
  const data = [...merged.values()]

  if (!report(data, 'résultat')) throw new Error('rien n’a été écrit.')
  // Écriture puis renommage : une coupure ne laisse pas un fichier tronqué.
  writeFileSync(`${values.cible}.tmp`, JSON.stringify(data, null, 2) + '\n')
  renameSync(`${values.cible}.tmp`, values.cible)
  console.log(`\n${added} ajouté(s), ${incoming.length - added} remplacé(s).`)
} catch (error) {
  console.error(`Import impossible : ${error.message}`)
  process.exitCode = 1
}

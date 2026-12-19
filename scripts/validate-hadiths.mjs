import { readFileSync } from 'node:fs'
import { report } from './report.mjs'

const file = process.argv[2] ?? new URL('../src/data/hadiths.json', import.meta.url)
try {
  // Le BOM qu'ajoutent certains éditeurs Windows ferait échouer JSON.parse.
  const data = JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''))
  process.exitCode = report(data, 'hadiths') ? 0 : 1
} catch (error) {
  console.error(`Fichier illisible ou JSON invalide : ${error.message}`)
  process.exitCode = 1
}

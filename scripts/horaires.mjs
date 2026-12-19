// Remplace le calendrier de la mosquée : node scripts/horaires.mjs fichier.js|json [année du calendrier]
// Formats : « const TIMES = {...} » ou JSON { calendar, iqama } (12 mois, clés = jours), comme chez Mawaqit.
import { readFileSync, writeFileSync } from 'node:fs'

const [file, year = '2026'] = process.argv.slice(2)
const text = readFileSync(file, 'utf8')
const data = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
const iqama = data.iqama ?? data.iqamaCalendar
const time = /^([01]\d|2[0-3]):[0-5]\d$/
const days = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const errors = []
days.forEach((length, m) => {
  for (let d = 1; d <= length; d++) {
    const a = data.calendar?.[m]?.[d], q = iqama?.[m]?.[d]
    if (a?.length !== 6 || !a.every((t) => time.test(t))) errors.push(`horaires du ${d}/${m + 1}`)
    if (q?.length !== 5 || !q.every((t) => /^\+\d{1,3}$/.test(t) || time.test(t))) errors.push(`iqama du ${d}/${m + 1}`)
  }
})
if (errors.length) {
  console.error(`Fichier refusé (${errors.length} problème(s)) : ${errors.slice(0, 5).join(', ')}`)
  process.exit(1)
}
const out = { mosquee: 'Mosquée Othmane Ibn Affane', annee: Number(year), jumua: '14:00', calendar: data.calendar, iqama }
writeFileSync(new URL('../src/data/horaires.json', import.meta.url), JSON.stringify(out) + '\n')
console.log('src/data/horaires.json mis à jour')

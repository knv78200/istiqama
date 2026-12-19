import { analyze, SLOTS } from './analytics.ts'
import { PRAYER_KEYS } from '../db/schema.ts'
import { PRAYER_NAMES } from './prayers.ts'
import type { Snapshot } from './dayStatus.ts'

const DAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche']
const TRIGGER_TEXT = { ennui: 'ennui', fatigue: 'fatigue', ecran: 'écran', stress: 'stress', solitude: 'solitude', soir: 'soir tard' }
const pct = (v: number | undefined) => (v === undefined ? 'n. d.' : `${v} %`)

/**
 * Anonymisé par construction : aucune note, aucun titre d'objectif, aucun lieu,
 * et les catégories ne sont jamais nommées.
 */
export function weeklyReport(s: Snapshot, today: string): string {
  const a = analyze(s, today, 7)
  const prayers = s.prayerLogs.filter((p) => p.date >= a.from && p.date <= today)
  const at = (key: string, status: string) => prayers.filter((p) => p.prayer === key && p.status === status).length
  const windows = a.heatmap.flatMap((row, d) => row.flatMap((n, slot) => (n ? [`- ${DAYS[d]}, ${SLOTS[slot].name.toLowerCase()} : ${n}`] : [])))

  return [
    '# Bilan des 7 derniers jours',
    '',
    `- Jours renseignés : ${a.tracked} / 7`,
    `- Jours sans écart : ${pct(a.cleanRate)}`,
    `- Série actuelle : ${a.streak} j (meilleure : ${a.best} j)`,
    `- Envies surmontées : ${a.urgeWins}`,
    `- Prières à la mosquée : ${pct(a.mosqueRate)}`,
    '',
    '## Prières (mosquée / maison / retard / manquée)',
    ...PRAYER_KEYS.map((k) => `- ${PRAYER_NAMES[k]} : ${['mosquee', 'maison', 'retard', 'manquee'].map((st) => at(k, st)).join(' / ')}`),
    '',
    '## Écarts',
    `- Catégorie A : ${a.categories.cat_a} ; catégorie B : ${a.categories.cat_b}`,
    `- Déclencheurs : ${a.triggers.map((t) => `${TRIGGER_TEXT[t.trigger]} (${t.n})`).join(', ') || 'aucun'}`,
    ...windows,
    '',
    'Aide-moi à faire un débrief bienveillant et concret : ce qui progresse, une fragilité à surveiller, et une seule action réaliste pour la semaine prochaine. Échantillon petit : reste prudent.',
  ].join('\n')
}

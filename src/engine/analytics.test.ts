import { expect, test } from 'vitest'
import { DEFAULT_PREFS } from './prayers.ts'
import { analyze } from './analytics.ts'
import { weeklyReport } from './weeklyReport.ts'
import type { Snapshot } from './dayStatus.ts'
import { shiftDate } from '../lib/date.ts'
import { configError } from '../lib/github.ts'
import { buildIcs } from '../lib/ics.ts'

const TODAY = '2026-12-19' // un samedi
const day = (n: number) => shiftDate(TODAY, -n)
const snapshot = (): Snapshot => ({
  objectives: [{ id: 1, title: 'Titre très privé', group: 'socle', active: false, createdOn: day(40) }],
  dayLogs: [{ date: day(1), note: 'secret' }],
  prayerLogs: [1, 2, 3, 4].map((n) => ({ date: day(n), prayer: 'dhuhr' as const, status: n < 3 ? ('mosquee' as const) : ('maison' as const) })),
  objectiveLogs: [],
  incidents: [{ id: 1, date: day(3), time: '02:30', category: 'cat_a', triggers: ['ecran'] }],
  urgeWins: [{ id: 1, date: day(1), time: '10:00' }],
})

test('indicateurs : taux, séries, mosquée, échantillon et carte de chaleur', () => {
  const a = analyze(snapshot(), TODAY, 7)
  expect(a).toMatchObject({ tracked: 4, cleanRate: 75, streak: 2, best: 2, urgeWins: 1, mosqueRate: 50 })
  expect(a.correlations[0]).toMatchObject({ with: { n: 2, rate: 100 }, without: { n: 2, rate: 50 }, small: true })
  expect(a.heatmap[2][4]).toBe(1) // mercredi, nuit
  expect(a.series).toHaveLength(7)
  expect(a.series.reduce((n, p) => n + p.ecart, 0)).toBe(1)
})

test('sans données, rien ne vaut zéro par défaut', () => {
  const empty: Snapshot = { objectives: [], dayLogs: [], prayerLogs: [], objectiveLogs: [], incidents: [], urgeWins: [] }
  expect(analyze(empty, TODAY, 'tout')).toMatchObject({ tracked: 0, cleanRate: undefined, mosqueRate: undefined, streak: 0 })
})

test('les longues périodes sont regroupées', () => {
  expect(analyze(snapshot(), TODAY, 90).series).toHaveLength(13)
})

test('le bilan hebdo ne contient ni note, ni titre, ni nom de catégorie', () => {
  const report = weeklyReport(snapshot(), TODAY)
  expect(report).toContain('Jours sans écart\u00a0: 75 %')
  expect(report).not.toMatch(/secret|Titre très privé|Regard|images|\bActe\b|Mantes/)
})

test('.ics : heures locales, rappel choisi, prières désactivées absentes', () => {
  const ics = buildIcs(DEFAULT_PREFS, { dhuhr: 15 }, 7, new Date(2026, 11, 19, 6, 0))
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(7)
  expect(ics).toContain('UID:2026-12-19-dhuhr@istiqama')
  expect(ics).toMatch(/DTSTART:20261219T12\d{4}\r\n/)
  expect(ics).toContain('TRIGGER:-PT15M')
  expect(ics).not.toContain('Fajr')
})

test('la configuration GitHub est contrôlée avant tout envoi', () => {
  const ok = { repo: 'moi/depot', path: 'backup.json', token: 'github_pat_abc' }
  expect(configError(ok)).toBeUndefined()
  for (const bad of [{ repo: 'moi' }, { repo: '../x' }, { repo: 'a/b/c' }, { path: '../x' }, { path: '/x' }, { token: '' }, { token: 'a b' }])
    expect(configError({ ...ok, ...bad }), JSON.stringify(bad)).toBeDefined()
})

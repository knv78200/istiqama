import assert from 'node:assert/strict'
import { test } from 'vitest'
import { getDayStatus, monthSummary, type Snapshot } from '../engine/dayStatus.ts'
import { DEFAULT_PREFS, nextPrayer, prayerTimes } from '../engine/prayers.ts'
import { clockText } from '../lib/clock.ts'
import { dateOfPastTime, isBackupStale, localDate, localDateTime, localTime, monthGrid } from '../lib/date.ts'
import { label } from '../lib/labels.ts'
import { hashPin, newSalt } from '../lib/pin.ts'
import { TABLES } from './schema.ts'
import { parseBackup } from './validate.ts'

const empty = () => Object.fromEntries(Object.keys(TABLES).map((n) => [n, [] as object[]]))
const file = (data: object, extra: object = {}) =>
  JSON.stringify({ app: 'istiqama', schemaVersion: 1, exportedAt: '2026-12-19T09:00', data, ...extra })

test('la date reste locale juste après minuit', () => {
  process.env.TZ = 'Europe/Paris'
  const d = new Date(2026, 6, 14, 0, 5) // encore le 13 juillet en UTC
  assert.equal(localDate(d), '2026-07-14')
  assert.equal(localDateTime(d), '2026-07-14T00:05')
})

test('une sauvegarde valide est acceptée', () => {
  const data = empty()
  data.dayLogs.push({ date: '2026-12-19', status: 'reussie' })
  data.prayerLogs.push({ date: '2026-12-19', prayer: 'fajr', status: 'mosquee' }, { date: '2026-12-19', prayer: 'asr', status: 'retard' })
  assert.equal(parseBackup(file(data)).data.prayerLogs.length, 2)
})

test('les sauvegardes douteuses sont refusées', () => {
  const bad = (table: string, ...rows: object[]) => file({ ...empty(), [table]: rows })
  const refused = [
    'pas du json',
    'null',
    file(empty(), { app: 'autre' }),
    file(empty(), { schemaVersion: 9 }),
    bad('incidents', { id: 1, date: '2026-12-19', time: '25:00', category: 'cat_a', triggers: [] }),
    bad('incidents', { id: 1, date: '2026-12-19', time: '23:00', category: 'cat_a', triggers: ['inconnu'] }),
    bad('settings', { id: 'app', discreet: false, prayer: { method: 'uoif', latitude: 90 } }),
    file({}),
    file({ ...empty(), intrus: [] }),
    bad('dayLogs', { date: '2026-02-30', status: 'reussie' }),
    bad('dayLogs', { date: '2026-12-19', status: 'reussie', extra: 1 }),
    bad('dayLogs', { date: '2026-12-19', status: 'reussie' }, { date: '2026-12-19', status: 'vide' }),
    bad('incidents', { id: 1, date: '2026-12-19', category: 'cat_c' }),
    bad('hadiths', { id: 'x', text: 'texte sans source', source: '' }),
  ]
  for (const json of refused) assert.throws(() => parseBackup(json), /Sauvegarde refusée/, json)
})

test('le hachage du PIN dépend du code et du sel', async () => {
  const salt = newSalt()
  assert.match(salt, /^[0-9a-f]{32}$/)
  const hash = await hashPin('1234', salt)
  assert.equal(hash, await hashPin('1234', salt))
  assert.notEqual(hash, await hashPin('1235', salt))
  assert.notEqual(hash, await hashPin('1234', newSalt()))
})

test('le mode discret remplace les libellés sensibles', () => {
  assert.equal(label('cat_a', false), 'Regard / images')
  assert.equal(label('cat_a', true), 'Écart A')
  assert.equal(label('cat_b', true), 'Écart B')
})

test('les fichiers v1 et v2 sont lisibles', () => {
  const data = empty()
  data.settings.push({ id: 'app', discreet: true })
  for (const schemaVersion of [1, 2, 3, 4, 5, 6, 7, 8]) assert.equal(parseBackup(file(data, { schemaVersion })).data.settings.length, 1)
})

test('horaires à Mantes-la-Jolie et prochaine prière', () => {
  process.env.TZ = 'Europe/Paris'
  const t = prayerTimes(new Date(2026, 11, 19), DEFAULT_PREFS)
  const hours = Object.values(t).map((d) => localTime(d))
  assert.deepEqual([...hours].sort(), hours, 'ordre chronologique')
  assert.ok(hours[1] > '12:40' && hours[1] < '13:05', 'Dhor proche de midi solaire : ' + hours[1])

  assert.equal(nextPrayer(new Date(2026, 11, 19, 12, 0), DEFAULT_PREFS).key, 'dhuhr')
  const night = nextPrayer(new Date(2026, 11, 19, 23, 0), DEFAULT_PREFS)
  assert.equal(night.key, 'fajr')
  assert.equal(localDate(night.at), '2026-12-20')

  const later = prayerTimes(new Date(2026, 11, 19), { ...DEFAULT_PREFS, adjustments: { ...DEFAULT_PREFS.adjustments, asr: 5 } })
  assert.equal(later.asr.getTime() - t.asr.getTime(), 5 * 60_000)
  const mwl = prayerTimes(new Date(2026, 11, 19), { ...DEFAULT_PREFS, method: 'mwl' })
  assert.ok(mwl.fajr < t.fajr, 'à 18°, Fajr est plus tôt qu’à 12°')
})

test('une heure future désigne la veille, et la sauvegarde périme après 7 jours', () => {
  const now = new Date(2026, 0, 1, 0, 10)
  assert.equal(dateOfPastTime('23:30', now), '2025-12-31')
  assert.equal(dateOfPastTime('00:05', now), '2026-01-01')
  assert.equal(isBackupStale(undefined, now), true)
  assert.equal(isBackupStale('2025-12-25T08:00', now), false)
  assert.equal(isBackupStale('2025-12-24T23:59', now), true)
  assert.equal(clockText(3725), '01:02:05')
})

test('les quatre états d’une journée', () => {
  const date = '2026-12-10'
  const base: Snapshot = { objectives: [], dayLogs: [], prayerLogs: [], objectiveLogs: [], incidents: [], urgeWins: [] }
  const prayers = (status: 'maison' | 'manquee', n = 5) =>
    (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).slice(0, n).map((prayer) => ({ date, prayer, status }))
  const coran = { id: 1, title: 'Coran', group: 'socle' as const, active: true, createdOn: '2026-12-01' }
  const day = (patch: Partial<Snapshot>) => getDayStatus(date, { ...base, ...patch })

  assert.equal(day({}), 'vide')
  assert.equal(day({ objectiveLogs: [{ date, objectiveId: 1, done: false, count: 0 }] }), 'vide')
  assert.equal(day({ dayLogs: [{ date, note: 'x' }] }), 'partielle')
  assert.equal(day({ prayerLogs: prayers('maison') }), 'reussie')
  assert.equal(day({ prayerLogs: prayers('manquee') }), 'partielle')
  assert.equal(day({ prayerLogs: prayers('maison', 4) }), 'partielle')
  assert.equal(day({ prayerLogs: prayers('maison', 4), prayersRequired: 4 }), 'reussie')
  assert.equal(day({ prayerLogs: prayers('maison'), objectives: [coran] }), 'partielle')
  assert.equal(day({ prayerLogs: prayers('maison'), objectives: [coran], objectiveLogs: [{ date, objectiveId: 1, done: true }] }), 'reussie')
  assert.equal(day({ prayerLogs: prayers('maison'), objectives: [{ ...coran, createdOn: '2026-12-11' }] }), 'reussie')
  assert.equal(day({ prayerLogs: prayers('maison'), incidents: [{ id: 1, date, time: '23:00', category: 'cat_b', triggers: [] }] }), 'ecart')
  assert.equal(getDayStatus('2026-12-11', { ...base, prayerLogs: prayers('maison') }), 'vide')

  assert.deepEqual(monthSummary(['reussie', 'partielle', 'ecart', 'vide', 'reussie']), { reussie: 2, partielle: 1, ecart: 1, vide: 1, cleanRate: 75 })
  assert.equal(monthSummary(['vide']).cleanRate, undefined)
})

test('la grille du mois ne décale aucune date (changements d’heure compris)', () => {
  process.env.TZ = 'Europe/Paris'
  for (const month of [2, 9, 11, -1]) {
    const { days } = monthGrid(2026, month)
    assert.equal(new Set(days).size, days.length)
    days.forEach((d, i) => assert.equal(+d.slice(8), i + 1, d))
  }
  const march = monthGrid(2026, 2)
  assert.equal(march.days.length, 31)
  assert.equal(march.lead, 6) // le 1er mars 2026 est un dimanche
})

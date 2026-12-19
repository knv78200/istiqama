import { expect, test } from 'vitest'
import { parseRappel } from './rappel.ts'

test('export de « rappel » : prières, jour, chute, envie tenue ; fichier étranger refusé', () => {
  const file = {
    start: '2026-11-17',
    phase: 2,
    days: { '2026-12-01': { p: [2, 1, 0, 0, 2], q: 3, am: 1, pm: 0, ts: 9 }, 'pas-une-date': {} },
    falls: [{ d: '2026-12-02', t: '2026-12-02T21:00:00.000Z' }],
    urges: [{ d: '2026-12-03', t: '2026-12-03T15:30:00.000Z', why: 'Fatigue', note: 'soir', held: true }, { d: '2026-12-02', t: 'x', held: false }],
    bl: { apps: true, dns: false },
  }
  const data = parseRappel(JSON.stringify(file))
  expect(data.prayerLogs.map((p) => `${p.prayer}:${p.status}`)).toEqual(['fajr:mosquee', 'dhuhr:maison', 'isha:mosquee'])
  expect(data.days).toEqual([{ date: '2026-12-01', coran: 3, tasbih: 5, am: true }])
  expect(data.falls).toEqual([{ date: '2026-12-02', time: '22:00' }])
  expect(data.urges).toEqual([{ date: '2026-12-03', time: '16:30', note: 'Fatigue — soir', triggers: ['fatigue'] }])
  expect(data.protection).toEqual(['apps'])
  expect(() => parseRappel('{"app":"istiqama"}')).toThrow('rappel')
  expect(() => parseRappel('nul')).toThrow('rappel')
})

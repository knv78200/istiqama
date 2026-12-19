import { describe, expect, test } from 'vitest'
import type { Rows, Trigger } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { getProposals, isSoftDay, softTarget } from './adaptive.ts'
import type { Snapshot } from './dayStatus.ts'
import { rankFor, rankThreshold, replayProgress, XP } from './progression.ts'

const TODAY = '2026-12-19'
const day = (n: number) => shiftDate(TODAY, -n)
const empty = (): Snapshot => ({ objectives: [], dayLogs: [], prayerLogs: [], objectiveLogs: [], incidents: [], urgeWins: [] })

const prayers = (date: string, status: Rows['prayerLogs']['status'] = 'maison') =>
  (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((prayer) => ({ date, prayer, status }))
const incident = (date: string, time = '15:00', triggers: Trigger[] = []) => ({ id: +date.slice(8), date, time, category: 'cat_a' as const, triggers })
/** `n` journées pleines, de la plus ancienne (il y a `n` jours) à hier. */
const cleanDays = (n: number): Snapshot => ({ ...empty(), prayerLogs: Array.from({ length: n }, (_, i) => prayers(day(i + 1))).flat() })

describe('progression', () => {
  test('7 jours propres : un bouclier, au plus deux', () => {
    expect(replayProgress(cleanDays(6), TODAY).shields).toBe(0)
    expect(replayProgress(cleanDays(7), TODAY)).toMatchObject({ shields: 1, multiplier: 1.1 })
    expect(replayProgress(cleanDays(30), TODAY).shields).toBe(2)
  })

  test('la journée en cours ne donne pas encore de bouclier', () => {
    const s = cleanDays(6)
    s.prayerLogs.push(...prayers(TODAY))
    expect(replayProgress(s, TODAY).shields).toBe(0)
  })

  test('écart avec bouclier : bouclier consommé, multiplicateur gardé', () => {
    const s = cleanDays(7)
    const before = replayProgress(s, TODAY)
    s.incidents.push(incident(TODAY))
    s.prayerLogs.push(...prayers(TODAY, 'mosquee'))
    const after = replayProgress(s, TODAY)
    expect(after).toMatchObject({ shields: 0, multiplier: 1.1 })
    expect(after.xp - before.xp).toBe(XP.incidentDayCap)
  })

  test('écart sans bouclier : multiplicateur à x1 puis reprise douce, sans perte d’XP', () => {
    const s = cleanDays(6)
    const before = replayProgress(s, TODAY)
    s.incidents.push(incident(day(1)))
    expect(replayProgress(s, TODAY)).toMatchObject({ shields: 0, streak: 0, multiplier: 1 })
    expect(replayProgress(s, TODAY).xp).toBeGreaterThan(0)
    expect(before.xp).toBeGreaterThan(0)
    expect(isSoftDay(TODAY, s)).toBe(true)
    expect(isSoftDay(day(2), s)).toBe(false)
    expect(softTarget(300)).toBe(100)
    expect(softTarget(100)).toBe(50)
  })

  test('barème, bonus et seuils de rang', () => {
    const s = empty()
    s.prayerLogs = prayers(TODAY, 'mosquee')
    s.urgeWins = [1, 2, 3, 4].map((id) => ({ id, date: TODAY, time: '10:00' }))
    expect(replayProgress(s, TODAY).xp).toBe(5 * 30 + 3 * XP.urgeWin + XP.greenDay)
    expect(XP.prayer.mosquee).toBeGreaterThan(XP.prayer.maison)
    expect(XP.prayer.maison).toBeGreaterThan(XP.prayer.retard)
    expect([rankFor(0), rankFor(199), rankFor(200), rankFor(1e9)]).toEqual([1, 1, 2, 10])
    expect(rankThreshold(10)).toBe(26000)
  })
})

describe('propositions', () => {
  test('récurrence « Scroll » l’après-midi : pause sans téléphone ciblée', () => {
    const s = empty()
    s.incidents = [incident(day(3), '14:20', ['ecran']), incident(day(6), '15:40', ['ecran'])]
    const [p] = getProposals(TODAY, s)
    expect(p).toMatchObject({ id: 'prevention:ecran', draft: { group: 'bouclier', title: 'Pause sans téléphone 15 min entre 14 h et 16 h' } })
    expect(p.why).toContain('l’après-midi')
    expect(getProposals(TODAY, s, [{ id: 'prevention:ecran', until: TODAY }])).toEqual([])
  })

  test('les écarts de plus de 14 jours sont ignorés', () => {
    const s = empty()
    s.incidents = [incident(day(20), '14:20', ['ecran']), incident(day(30), '15:40', ['ecran'])]
    expect(getProposals(TODAY, s)).toEqual([])
  })

  test('mosquée : la journée avant Icha et Fajr', () => {
    const [p] = getProposals(TODAY, cleanDays(4))
    expect(p).toMatchObject({ id: 'mosquee:dhuhr', draft: { title: 'Viser Dhor à la mosquée', until: TODAY } })
  })

  test('istighfar : monte, redescend, et attend après un changement', () => {
    const run = (doneDays: number, target: number, targetSince?: string) => {
      const s = cleanDays(5)
      s.prayerLogs = s.prayerLogs.map((p) => ({ ...p, status: 'mosquee' as const }))
      s.objectives = [{ id: 2, title: 'Istighfar', group: 'progressif', target, targetSince, active: true, createdOn: day(30) }]
      s.objectiveLogs = Array.from({ length: doneDays }, (_, i) => ({ date: day(i + 1), objectiveId: 2, done: true, count: target }))
      return getProposals(TODAY, s).find((p) => p.id === 'istighfar')
    }
    expect(run(5, 100)).toMatchObject({ target: 300 })
    expect(run(1, 300)).toMatchObject({ target: 100 })
    expect(run(3, 300)).toBeUndefined()
    expect(run(5, 1000)).toBeUndefined()
    expect(run(5, 300, day(2))).toBeUndefined()
  })
})

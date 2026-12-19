import { expect, test } from 'vitest'
import type { Rows } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { getDayStatus, type Snapshot } from './dayStatus.ts'
import { isGold, replayPlan } from './plan.ts'

const MONDAY = '2026-12-07'
const day = (n: number) => shiftDate(MONDAY, n)
const empty = (): Snapshot => ({ objectives: [], dayLogs: [], prayerLogs: [], objectiveLogs: [], incidents: [], urgeWins: [], planStart: MONDAY })
const full = (date: string): Rows['dayLogs'] => ({ date, coran: 2, istighfar: 100, salawat: 10, rawatib: 2, am: true, pm: true })
const mosque = (date: string) => (['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map((prayer) => ({ date, prayer, status: 'mosquee' as const }))
const span = (from: number, length: number) => Array.from({ length }, (_, i) => day(from + i))

test('journée tenue avec le minimum, dorée avec les paliers', () => {
  const s = empty()
  s.prayerLogs = mosque(MONDAY)
  s.dayLogs = [{ date: MONDAY, coran: 2, am: true, pm: true }]
  expect(getDayStatus(MONDAY, s)).toBe('reussie')
  const levels = replayPlan(s, MONDAY).levels
  expect(isGold(MONDAY, s, levels, 1)).toBe(false)
  s.dayLogs = [full(MONDAY)]
  expect(isGold(MONDAY, s, levels, 1)).toBe(true)
  s.dayLogs = [{ date: MONDAY, coran: 1, am: true, pm: true }]
  expect(getDayStatus(MONDAY, s)).toBe('partielle')
  // Avant le début du plan, l'ancienne règle reste : l'historique n'est pas réécrit.
  expect(getDayStatus(MONDAY, { ...s, planStart: day(1) })).toBe('reussie')
})

test('paliers : deux montées au plus, descente si négligé, jours allégés protecteurs', () => {
  const s = empty()
  s.dayLogs = span(0, 7).map(full)
  expect(replayPlan(s, day(6)).levels.coran).toBe(2)
  expect(replayPlan(s, day(7)).levels).toEqual({ coran: 3, istighfar: 150, salawat: 10, rawatib: 2 })
  // Semaine suivante : rien n'atteint les nouveaux paliers du Coran et de l'istighfar.
  s.dayLogs.push(...span(7, 7).map((date) => ({ ...full(date), coran: 1, istighfar: 0 })))
  expect(replayPlan(s, day(14)).levels).toEqual({ coran: 2, istighfar: 100, salawat: 20, rawatib: 4 })
  s.dayLogs = [...span(0, 7).map(full), ...span(7, 7).map((date) => ({ date, light: true }))]
  expect(replayPlan(s, day(14)).levels.coran).toBe(3)
  // Une semaine sans rien ouvrir ne change rien.
  expect(replayPlan(s, day(21)).levels).toEqual(replayPlan(s, day(14)).levels)
})

test('phase 2 après 20 jours sur 30 à la mosquée, sans retour en arrière', () => {
  const s = empty()
  const only = (date: string) => mosque(date).filter((p) => p.prayer === 'fajr' || p.prayer === 'isha')
  s.prayerLogs = span(0, 19).flatMap(only)
  expect(replayPlan(s, day(19))).toMatchObject({ phase: 1, phaseDays: 19 })
  s.prayerLogs = span(0, 20).flatMap(only)
  expect(replayPlan(s, day(19)).phase).toBe(2)
  expect(replayPlan(s, day(90)).phase).toBe(2)
})

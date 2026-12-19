import { expect, test } from 'vitest'
import { localTime } from '../lib/date.ts'
import { DEFAULT_PREFS, iqamaTimes, mosqueDay, prayerTimes } from './prayers.ts'

test('horaires de la mosquée : adhan, iqama, Jumua et changement d’heure', () => {
  const day = new Date(2026, 11, 19)
  expect(localTime(prayerTimes(day, DEFAULT_PREFS).fajr)).toBe('07:20')
  expect(localTime(iqamaTimes(day, DEFAULT_PREFS)!.maghrib)).toBe('17:07')
  expect(localTime(mosqueDay(new Date(2026, 11, 18)).iqama.dhuhr)).toBe('14:00')
  // En 2027 l'heure d'été commence le 28 mars, un jour avant celle du calendrier (2026).
  expect(localTime(mosqueDay(new Date(2027, 2, 28)).adhan.fajr)).toBe('06:25')
  expect(localTime(mosqueDay(new Date(2026, 2, 28)).adhan.fajr)).toBe('05:25')
})

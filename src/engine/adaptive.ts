import type { Objective } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { getDayStatus, type Snapshot } from './dayStatus.ts'

export const TIERS = [100, 300, 500, 1000]

/** Reprise douce : lendemain d'un écart (48 h si la reprise n'est pas réussie) ou après deux journées partielles. */
export function isSoftDay(date: string, s: Snapshot) {
  const [first, second] = [1, 2].map((n) => getDayStatus(shiftDate(date, -n), s))
  return first === 'ecart' || (second === 'ecart' && first !== 'reussie') || (first === 'partielle' && second === 'partielle')
}

export const softTarget = (target: number) => TIERS.findLast((t) => t < target) ?? Math.ceil(target / 2)

/** Un objectif à durée limitée n'apparaît que sur sa période. */
export const isLive = (o: Objective, date: string) => !o.until || (date >= o.createdOn && date <= o.until)


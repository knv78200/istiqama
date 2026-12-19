import { useLiveQuery } from 'dexie-react-hooks'
import { splitByDay } from '../engine/dayStatus.ts'
import { replayPlan } from '../engine/plan.ts'
import { loadSnapshot } from './snapshot.ts'

/** Phase, paliers et saisies d'un jour, recalculés à chaque changement. */
export const usePlan = (date: string) =>
  useLiveQuery(async () => {
    const snapshot = await loadSnapshot('0000-00-00', date)
    return { snapshot, day: splitByDay(snapshot)(date), plan: replayPlan(snapshot, date) }
  }, [date])

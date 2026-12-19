import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { rankFor, replayProgress } from '../engine/progression.ts'
import { db } from './db.ts'
import { loadSnapshot } from './snapshot.ts'

/** Le rang acquis est mémorisé : ni une correction ni un effacement ne le font redescendre. */
export function useProgress(today: string) {
  const state = useLiveQuery(async () => {
    const s = await loadSnapshot('0000-00-00', '9999-99-99')
    const real = <T extends { isDemo?: boolean }>(rows: T[]) => rows.filter((r) => !r.isDemo)
    const progress = replayProgress(s, today)
    // Les données de démo s'affichent mais ne sont jamais mémorisées.
    const own = replayProgress(
      { ...s, dayLogs: real(s.dayLogs), prayerLogs: real(s.prayerLogs), objectiveLogs: real(s.objectiveLogs), incidents: real(s.incidents), urgeWins: real(s.urgeWins) },
      today,
    )
    const stored = await db.progressState.get('me')
    const kept = Math.max(stored?.level ?? 1, rankFor(own.xp))
    return { ...progress, rank: Math.max(kept, rankFor(progress.xp)), own, kept, stored }
  }, [today])

  useEffect(() => {
    if (!state) return
    const { stored, kept, own } = state
    if (stored?.level !== kept || stored.xp !== own.xp || stored.shields !== own.shields)
      void db.progressState.put({ id: 'me', level: kept, xp: own.xp, shields: own.shields })
  }, [state])

  return state
}

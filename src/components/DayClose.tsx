import { useLiveQuery } from 'dexie-react-hooks'
import { saveDayText } from '../db/actions.ts'
import { db } from '../db/db.ts'
import { isLive } from '../engine/adaptive.ts'
import { pluralize } from '../utils/formatFr.ts'

const field = 'mt-1 w-full rounded-xl border border-line bg-surface2 p-3'

export function DayClose({ date }: { date: string }) {
  const data = useLiveQuery(async () => {
    const [log, prayers, objectives, done] = await Promise.all([
      db.dayLogs.get(date),
      db.prayerLogs.where('date').equals(date).toArray(),
      db.objectives.filter((o) => o.active && isLive(o, date)).toArray(),
      db.objectiveLogs.where('date').equals(date).toArray(),
    ])
    const validated = objectives.filter((o) => done.some((l) => l.objectiveId === o.id && l.done)).length
    return { date, log, prayers: prayers.filter((p) => p.status !== 'manquee').length, total: objectives.length, done: validated }
  }, [date])
  if (!data || data.date !== date) return null

  return (
    <details className="card">
      <summary className="min-h-11 content-center font-serif text-lg">Clôturer ma journée</summary>
      <div className="mt-2 flex flex-col gap-3 text-sm">
        <p className="text-muted">
          {pluralize(data.prayers, 'prière accomplie', 'prières accomplies')} sur 5 · {pluralize(data.done, 'objectif validé', 'objectifs validés')} sur {data.total}
        </p>
        <label key={`note-${date}`}>
          Note du jour
          <textarea defaultValue={data.log?.note} onChange={(e) => void saveDayText(date, { note: e.target.value })} rows={3} className={field} />
        </label>
        <label key={`intention-${date}`}>
          Mon intention pour Fajr demain
          <input defaultValue={data.log?.intention} onChange={(e) => void saveDayText(date, { intention: e.target.value })} className={field} />
        </label>
      </div>
    </details>
  )
}

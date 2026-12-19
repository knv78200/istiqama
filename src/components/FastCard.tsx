import { useLiveQuery } from 'dexie-react-hooks'
import { setDayFlag } from '../db/actions.ts'
import { db } from '../db/db.ts'

/** Proposé le lundi et le jeudi ; rien à l'écran les autres jours. */
export function FastCard({ date }: { date: string }) {
  const log = useLiveQuery(() => db.dayLogs.get(date), [date])
  const weekday = new Date(`${date}T12:00`).getDay()
  if (weekday !== 1 && weekday !== 4) return null
  return (
    <label className="card flex min-h-12 items-center gap-3">
      <input type="checkbox" checked={!!log?.fast} onChange={(e) => void setDayFlag(date, 'fast', e.target.checked)} className="size-6 accent-emerald" />
      <span>
        <span className="font-semibold">Jeûne du {weekday === 1 ? 'lundi' : 'jeudi'}</span>
        <span className="block text-sm text-muted">Facultatif</span>
      </span>
    </label>
  )
}

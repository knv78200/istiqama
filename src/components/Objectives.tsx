import { useLiveQuery } from 'dexie-react-hooks'
import { Check, RotateCcw } from 'lucide-react'
import { addCount, resetCount, setObjectiveDone } from '../db/actions.ts'
import { db } from '../db/db.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { isLive, isSoftDay, softTarget } from '../engine/adaptive.ts'
import { GROUPS, type Objective, type Rows } from '../db/schema.ts'
import { shiftDate } from '../lib/date.ts'
import { buzz } from '../lib/haptics.ts'
import { toast } from '../lib/toast.ts'

export const GROUP_NAMES: Record<Objective['group'], string> = { socle: 'Socles', progressif: 'Progressifs', bouclier: 'Boucliers' }

/** `history` : affiche aussi les objectifs masqués depuis, s'ils ont une saisie ce jour-là. */
export function Objectives({ date, history }: { date: string; history?: boolean }) {
  const objectives = useLiveQuery(() => db.objectives.toArray())
  const logs = useLiveQuery(() => db.objectiveLogs.where('date').equals(date).toArray(), [date])
  const soft = useLiveQuery(async () => isSoftDay(date, await loadSnapshot(shiftDate(date, -2), date)), [date])
  if (!objectives || !logs || soft === undefined) return null

  return (
    <>
      {soft && <p className="rounded-xl border border-line px-4 py-2 text-sm text-muted">Reprise douce : objectifs progressifs allégés ce jour-là.</p>}
      {GROUPS.map((group) => {
        const items = objectives.filter(
          (o) => o.group === group && ((o.active && isLive(o, date)) || (history && logs.some((l) => l.objectiveId === o.id))),
        )
        if (!items.length) return null
        // Un groupe terminé se replie, sauf dans la fiche d'un jour passé.
        const complete = !history && items.every((o) => logs.find((l) => l.objectiveId === o.id)?.done)
        return (
          <details key={`${group}-${complete}`} open={!complete} className="group">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-serif text-lg">
              <h2>{GROUP_NAMES[group]}</h2>
              <span className={`font-sans text-sm ${complete ? 'text-emerald' : 'text-muted'}`}>{complete ? '✓ Terminé' : ''}</span>
            </summary>
            <div className="flex flex-col gap-2">
            {items.map((o) => {
              const log = logs.find((l) => l.objectiveId === o.id)
              return o.target ? (
                <Tasbih key={o.id} date={date} objective={soft && group === 'progressif' ? { ...o, target: softTarget(o.target) } : o} log={log} />
              ) : (
                <button
                  key={o.id}
                  type="button"
                  aria-pressed={!!log?.done}
                  onClick={() => {
                    buzz()
                    void setObjectiveDone(date, o.id, !log?.done).then((undo) => toast(log?.done ? 'Objectif décoché' : 'Objectif validé', undo))
                  }}
                  className="card flex min-h-14 items-center gap-3 text-left transition active:scale-[0.98]"
                >
                  <Mark done={!!log?.done} />
                  {o.title}
                </button>
              )
            })}
            </div>
          </details>
        )
      })}
    </>
  )
}

function Mark({ done }: { done: boolean }) {
  return (
    <span aria-hidden="true" className={`flex size-6 shrink-0 items-center justify-center rounded-full border ${done ? 'border-emerald bg-emerald text-bg' : 'border-muted'}`}>
      {done && <Check className="size-4" />}
    </span>
  )
}

function Tasbih({ date, objective, log }: { date: string; objective: Objective; log?: Rows['objectiveLogs'] }) {
  const count = log?.count ?? 0
  const target = objective.target!
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <Mark done={!!log?.done} />
        <span className="flex-1">{objective.title}</span>
        <span aria-live="polite" className={log?.done ? 'text-emerald' : 'text-muted'}>
          {count} / {target}
          {log?.done && <span className="sr-only"> — objectif atteint</span>}
        </span>
      </div>
      <div role="progressbar" aria-label={objective.title} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(count, target)} className="h-2 overflow-hidden rounded-full bg-vide">
        <div className="h-full bg-emerald transition-[width]" style={{ width: `${Math.min(100, (count / target) * 100)}%` }} />
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {[1, 10, 33, 100].map((step) => (
          <button
            key={step}
            type="button"
            onClick={async () => {
              const { reached, undo } = await addCount(date, objective, step)
              buzz(reached ? [30, 60, 30] : 10)
              toast(`+${step} ajouté`, undo)
            }}
            className="btn min-h-12 px-0 transition active:scale-95"
          >
            +{step}
          </button>
        ))}
        <button
          type="button"
          aria-label={`Remettre à zéro : ${objective.title}`}
          disabled={!count}
          onClick={() => void resetCount(date, objective.id).then((undo) => toast('Compteur remis à zéro', undo))}
          className="btn min-h-12 px-0 text-muted disabled:opacity-40"
        >
          <RotateCcw aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Minus, Pencil, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { addCount, resetCount, setObjectiveDone } from '../db/actions.ts'
import { db, saveSettings, useSettings } from '../db/db.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { GROUPS, type Objective, type Rows } from '../db/schema.ts'
import { isLive, isSoftDay, softTarget, TIERS } from '../engine/adaptive.ts'
import { shiftDate } from '../lib/date.ts'
import { GROUP_NAMES } from '../lib/groups.ts'
import { buzz } from '../lib/haptics.ts'
import { toast } from '../lib/toast.ts'
import { number } from '../utils/formatFr.ts'
import { ObjectiveForm } from './ObjectiveForm.tsx'
import { Sheet } from './Sheet.tsx'

/** `history` : fiche d'un jour, affiche aussi les objectifs masqués depuis et ne replie rien. */
export function Objectives({ date, history }: { date: string; history?: boolean }) {
  const objectives = useLiveQuery(() => db.objectives.toArray())
  const logs = useLiveQuery(() => db.objectiveLogs.where('date').equals(date).toArray(), [date])
  const soft = useLiveQuery(async () => isSoftDay(date, await loadSnapshot(shiftDate(date, -2), date)), [date])
  const [editing, setEditing] = useState<Objective | 'new'>()
  if (!objectives || !logs || soft === undefined) return null
  const close = () => setEditing(undefined)

  return (
    <>
      {soft && <p className="rounded-xl border border-line px-4 py-2 text-sm text-muted">Reprise douce : objectifs progressifs allégés ce jour-là.</p>}
      {GROUPS.map((group) => {
        const items = objectives.filter(
          (o) => o.group === group && ((o.active && isLive(o, date)) || (history && logs.some((l) => l.objectiveId === o.id))),
        )
        if (!items.length) return null
        const complete = !history && items.every((o) => logs.find((l) => l.objectiveId === o.id)?.done)
        return (
          <details key={`${group}-${complete}`} open={!complete}>
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-serif text-lg">
              <h2>{GROUP_NAMES[group]}</h2>
              <span className="font-sans text-sm text-emerald">{complete ? '✓ Terminé' : ''}</span>
            </summary>
            <div className="flex flex-col gap-2">
              {items.map((o) => {
                const log = logs.find((l) => l.objectiveId === o.id)
                if (o.unit && o.target) return <Pages key={o.id} date={date} objective={o} log={log} onEdit={() => setEditing(o)} />
                if (o.target)
                  return <Tasbih key={o.id} date={date} objective={soft && group === 'progressif' ? { ...o, target: softTarget(o.target) } : o} log={log} />
                return (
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
      {!history && (
        <button type="button" className="btn text-sm text-muted" onClick={() => setEditing('new')}>
          <Plus aria-hidden="true" className="size-4" /> Ajouter un objectif
        </button>
      )}
      {editing && (
        <Sheet title={editing === 'new' ? 'Nouvel objectif' : 'Modifier l’objectif'} onClose={close}>
          <ObjectiveForm objective={editing === 'new' ? undefined : editing} onDone={close} />
        </Sheet>
      )}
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

type CounterProps = { date: string; objective: Objective; log?: Rows['objectiveLogs'] }

async function count(date: string, objective: Objective, step: number) {
  const { reached, undo } = await addCount(date, objective, step)
  buzz(reached ? [30, 60, 30] : 10)
  toast(step > 0 ? `+${step} ajouté` : `${step} retiré`, undo)
}

const valueOf = ({ objective, log }: CounterProps) => log?.count ?? (log?.done ? objective.target! : 0)

function Counter({ extra, ...props }: CounterProps & { extra?: ReactNode }) {
  const { objective, log } = props
  const value = valueOf(props)
  const target = objective.target!
  return (
    <>
      <div className="flex items-center gap-3">
        <Mark done={!!log?.done} />
        <span className="flex-1">{objective.title}</span>
        <span aria-live="polite" className={log?.done ? 'text-emerald' : 'text-muted'}>
          {number(value)} / {number(target)}
          {objective.unit ? ' pages' : ''}
        </span>
        {extra}
      </div>
      <div role="progressbar" aria-label={objective.title} aria-valuemin={0} aria-valuemax={target} aria-valuenow={Math.min(value, target)} className="h-2 overflow-hidden rounded-full bg-vide">
        <div className="h-full bg-emerald transition-[width]" style={{ width: `${Math.min(100, (value / target) * 100)}%` }} />
      </div>
    </>
  )
}

/** Lecture par pages, avec un marque-page gardé d'un jour à l'autre. */
function Pages({ onEdit, ...props }: CounterProps & { onEdit: () => void }) {
  const { date, objective } = props
  const settings = useSettings()
  return (
    <div className="card flex flex-col gap-3">
      <Counter
        {...props}
        extra={
          <button type="button" aria-label={`Modifier : ${objective.title}`} onClick={onEdit} className="flex size-11 items-center justify-center text-muted">
            <Pencil aria-hidden="true" className="size-4" />
          </button>
        }
      />
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" disabled={!valueOf(props)} onClick={() => void count(date, objective, -1)} className="btn disabled:opacity-40">
          <Minus aria-hidden="true" className="size-4" /> 1 page
        </button>
        <button type="button" onClick={() => void count(date, objective, 1)} className="btn">
          <Plus aria-hidden="true" className="size-4" /> 1 page
        </button>
      </div>
      {settings && (
        <label className="flex items-center gap-2 text-sm text-muted">
          Marque-page
          <input
            defaultValue={settings.coranBookmark}
            onChange={(e) => void saveSettings({ coranBookmark: e.target.value })}
            placeholder="Sourate, page ou verset"
            className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3 text-ink"
          />
        </label>
      )}
    </div>
  )
}

function Tasbih(props: CounterProps) {
  const { date, objective, log } = props
  const next = TIERS.find((t) => t > objective.target!)
  const empty = !log?.count
  return (
    <div className="card flex flex-col gap-3">
      <Counter {...props} />
      <p className="-mt-1 text-xs text-muted">
        {/istighfar/i.test(objective.title) && 'Astaghfirullah · '}
        {next ? `palier ${number(objective.target!)}, puis ${number(next)}` : 'palier le plus haut'}
      </p>
      <div className="grid grid-cols-4 gap-1.5">
        {[1, 10, 33, 100].map((step) => (
          <button key={step} type="button" onClick={() => void count(date, objective, step)} className="btn min-h-12 px-0">
            +{step}
          </button>
        ))}
      </div>
      {/* Correction à l'écart des boutons d'ajout, pour éviter les appuis accidentels. */}
      <details className="text-sm text-muted">
        <summary className="min-h-11 content-center text-center">Corriger</summary>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" disabled={empty} onClick={() => void count(date, objective, -1)} className="btn disabled:opacity-40">
            −1
          </button>
          <button
            type="button"
            disabled={empty}
            onClick={() => void resetCount(date, objective.id).then((undo) => toast('Compteur remis à zéro', undo))}
            className="btn disabled:opacity-40"
          >
            Remettre à zéro
          </button>
        </div>
      </details>
    </div>
  )
}

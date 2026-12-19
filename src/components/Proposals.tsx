import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { dismissProposal, saveObjective } from '../db/actions.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import type { Settings } from '../db/schema.ts'
import { getProposals, WINDOW_DAYS, type Proposal } from '../engine/adaptive.ts'
import { shiftDate } from '../lib/date.ts'

export function Proposals({ date, dismissed }: { date: string; dismissed: Settings['dismissed'] }) {
  const snapshot = useLiveQuery(() => loadSnapshot(shiftDate(date, -WINDOW_DAYS - 2), date), [date])
  const items = snapshot ? getProposals(date, snapshot, dismissed) : []
  if (!items.length) return null
  return (
    <section aria-labelledby="titre-propositions" className="flex flex-col gap-2">
      <h2 id="titre-propositions" className="text-lg">
        Suggestions adaptatives
      </h2>
      {items.map((p) => (
        <Card key={p.id} date={date} proposal={p} />
      ))}
    </section>
  )
}

function Card({ date, proposal: p }: { date: string; proposal: Proposal }) {
  const initial = p.kind === 'target' ? String(p.target) : p.draft.title
  const [value, setValue] = useState(initial)
  const [editing, setEditing] = useState(false)
  const target = Number(value)
  const valid = p.kind === 'target' ? Number.isInteger(target) && target >= 1 && target <= 100000 : value.trim() !== ''
  const heading = p.kind === 'target' ? `${p.objective.title} : passer à ${value}` : value
  const dismiss = () => dismissProposal(p.id, shiftDate(date, p.ignoreDays - 1))

  async function accept() {
    if (p.kind === 'target') await saveObjective({ ...p.objective, target })
    else await saveObjective({ ...p.draft, title: value.trim(), active: true })
    await dismiss()
  }

  return (
    <div className="card flex flex-col gap-2 p-3">
      <p>{heading}</p>
      <p className="text-sm text-muted">{p.why}</p>
      {editing && (
        <input
          aria-label={p.kind === 'target' ? 'Nouvelle cible' : 'Intitulé de l’objectif'}
          inputMode={p.kind === 'target' ? 'numeric' : 'text'}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          className="min-h-11 w-full rounded-xl border border-line bg-surface2 px-3"
        />
      )}
      <div className="grid grid-cols-3 gap-2">
        <button type="button" disabled={!valid} onClick={accept} className="btn bg-emerald text-sm text-bg disabled:opacity-40">
          Accepter
        </button>
        <button type="button" aria-expanded={editing} onClick={() => setEditing(!editing)} className="btn text-sm">
          Ajuster
        </button>
        <button type="button" onClick={dismiss} className="btn text-sm text-muted">
          Ignorer
        </button>
      </div>
    </div>
  )
}

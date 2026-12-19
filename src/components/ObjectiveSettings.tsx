import { isLive } from '../engine/adaptive.ts'
import { pluralize } from '../utils/formatFr.ts'
import { Summary } from './Summary.tsx'
import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { db } from '../db/db.ts'
import { localDate } from '../lib/date.ts'
import { GROUP_NAMES } from '../lib/groups.ts'
import { ObjectiveForm } from './ObjectiveForm.tsx'

export function ObjectiveSettings() {
  const objectives = useLiveQuery(() => db.objectives.toArray())
  const [editing, setEditing] = useState<number | 'new'>()
  const close = () => setEditing(undefined)

  return (
    <details className="card">
      <Summary title="Objectifs" badge={objectives && pluralize(objectives.filter((o) => o.active && isLive(o, localDate())).length, 'actif', 'actifs')} />
      <ul className="mt-3 flex flex-col gap-2">
        {objectives?.filter((o) => !o.until || o.until >= localDate()).map((o) => (
          <li key={o.id}>
            {editing === o.id ? (
              <ObjectiveForm objective={o} onDone={close} />
            ) : (
              <button type="button" onClick={() => setEditing(o.id)} className="btn w-full justify-between py-2 text-left">
                <span className={o.active ? '' : 'text-muted line-through'}>{o.title}</span>
                <span className="shrink-0 text-xs text-muted">{o.active ? GROUP_NAMES[o.group] : 'Masqué'}</span>
              </button>
            )}
          </li>
        ))}
        <li>
          {editing === 'new' ? (
            <ObjectiveForm onDone={close} />
          ) : (
            <button type="button" onClick={() => setEditing('new')} className="btn w-full">
              Ajouter un objectif
            </button>
          )}
        </li>
      </ul>
    </details>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type FormEvent } from 'react'
import { saveObjective } from '../db/actions.ts'
import { db } from '../db/db.ts'
import { localDate } from '../lib/date.ts'
import { GROUPS, type Objective } from '../db/schema.ts'
import { GROUP_NAMES } from './Objectives.tsx'

const field = 'min-h-11 w-full rounded-xl border border-line bg-surface2 px-3'

export function ObjectiveSettings() {
  const objectives = useLiveQuery(() => db.objectives.toArray())
  const [editing, setEditing] = useState<number | 'new'>()
  const close = () => setEditing(undefined)

  return (
    <details className="card">
      <summary className="min-h-11 content-center font-serif text-lg">Objectifs</summary>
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

function ObjectiveForm({ objective, onDone }: { objective?: Objective; onDone: () => void }) {
  const [error, setError] = useState('')

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title')).trim()
    const raw = String(form.get('target')).trim()
    const target = raw ? Number(raw) : undefined
    if (!title) return setError('Donnez un nom à l’objectif.')
    if (target !== undefined && !(Number.isInteger(target) && target >= 1 && target <= 100000))
      return setError('La cible doit être un nombre entier entre 1 et 100 000.')
    await saveObjective({
      id: objective?.id,
      until: objective?.until,
      title,
      target,
      group: form.get('group') as Objective['group'],
      active: form.get('active') === 'on',
    })
    onDone()
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 rounded-xl border border-line p-3 text-sm">
      <label>
        Nom
        <input name="title" defaultValue={objective?.title} autoFocus className={field} />
      </label>
      <label>
        Groupe
        <select name="group" defaultValue={objective?.group ?? 'socle'} className={field}>
          {GROUPS.map((g) => (
            <option key={g} value={g}>
              {GROUP_NAMES[g]}
            </option>
          ))}
        </select>
      </label>
      <label>
        Cible du compteur (vide : simple case à cocher)
        <input name="target" inputMode="numeric" defaultValue={objective?.target} className={field} />
      </label>
      <label className="flex min-h-11 items-center gap-2">
        <input type="checkbox" name="active" defaultChecked={objective?.active ?? true} className="size-5 accent-emerald" />
        Affiché dans « Aujourd’hui »
      </label>
      {error && (
        <p role="alert" className="text-partielle">
          {error}
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onDone} className="btn">
          Annuler
        </button>
        <button type="submit" className="btn bg-emerald text-bg">
          Enregistrer
        </button>
      </div>
    </form>
  )
}

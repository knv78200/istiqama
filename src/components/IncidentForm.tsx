import { useState } from 'react'
import { CATEGORIES, TRIGGERS, type Category, type Trigger } from '../db/schema.ts'
import { label } from '../lib/labels.ts'

export const TRIGGER_NAMES: Record<Trigger, string> = {
  ennui: 'Ennui',
  fatigue: 'Fatigue',
  ecran: 'Scroll / écran',
  stress: 'Stress',
  solitude: 'Solitude',
  soir: 'Soir tard',
}

type Values = { time: string; category?: Category; triggers: Trigger[] }

/** Toucher une catégorie enregistre. */
export function IncidentForm({
  discreet,
  initial,
  hint,
  onSave,
}: {
  discreet: boolean
  initial: Values
  hint?: (time: string) => string | undefined
  onSave: (time: string, category: Category, triggers: Trigger[]) => Promise<unknown>
}) {
  const [time, setTime] = useState(initial.time)
  const [triggers, setTriggers] = useState(initial.triggers)
  const [saving, setSaving] = useState(false)
  const message = time ? hint?.(time) : undefined

  return (
    <>
      <label className="flex items-center justify-between gap-3">
        Heure approximative
        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="min-h-11 rounded-xl border border-line bg-surface2 px-3" />
      </label>
      {message && <p className="text-sm text-partielle">{message}</p>}
      <fieldset>
        <legend className="mb-2 text-sm text-muted">Déclencheurs (facultatif)</legend>
        <div className="flex flex-wrap gap-2">
          {TRIGGERS.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={triggers.includes(t)}
              onClick={() => setTriggers((list) => (list.includes(t) ? list.filter((x) => x !== t) : [...list, t]))}
              className={`min-h-11 rounded-full border px-4 text-sm ${triggers.includes(t) ? 'border-gold bg-surface2 text-gold' : 'border-line text-muted'}`}
            >
              {TRIGGER_NAMES[t]}
            </button>
          ))}
        </div>
      </fieldset>
      <p className="text-sm text-muted">Touchez la catégorie pour enregistrer.</p>
      <div className="grid grid-cols-2 gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={initial.category && initial.category === c}
            disabled={!time || saving}
            onClick={async () => {
              setSaving(true)
              await onSave(time, c, triggers)
              setSaving(false)
            }}
            className={`btn min-h-14 disabled:opacity-40 ${initial.category === c ? 'border-gold' : ''}`}
          >
            {label(c, discreet)}
          </button>
        ))}
      </div>
    </>
  )
}

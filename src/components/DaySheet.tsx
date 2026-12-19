import { useLiveQuery } from 'dexie-react-hooks'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { addIncident, addUrgeWin, deleteIncident, deleteUrgeWin, saveDayText, updateIncident } from '../db/actions.ts'
import type { Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { DEFAULT_PREFS } from '../engine/prayers.ts'
import { localDate, localTime } from '../lib/date.ts'
import { toast } from '../lib/toast.ts'
import { label } from '../lib/labels.ts'
import { IncidentForm, TRIGGER_NAMES } from './IncidentForm.tsx'
import { Objectives } from './Objectives.tsx'
import { Prayers } from './Prayers.tsx'
import { Sheet } from './Sheet.tsx'

/** Tout est rattaché à la chaîne « YYYY-MM-DD » de la case : aucun décalage possible. */
export function DaySheet({ date, settings, onClose }: { date: string; settings: Settings; onClose: () => void }) {
  const day = useLiveQuery(() => loadSnapshot(date, date), [date])
  const [editing, setEditing] = useState<number>()
  const [adding, setAdding] = useState(false)
  const title = new Date(`${date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

  const istighfar = day?.objectiveLogs.reduce(
    // shortcut: repéré au titre ; ajouter un type d'objectif si le renommage devient courant.
    (sum, l) => sum + (/istighfar/i.test(day.objectives.find((o) => o.id === l.objectiveId)?.title ?? '') ? (l.count ?? 0) : 0),
    0,
  )

  return (
    <Sheet title={title.charAt(0).toUpperCase() + title.slice(1)} full onClose={onClose}>
      {day && (
        <>
          <Prayers date={date} prefs={settings.prayer ?? DEFAULT_PREFS} />
          <Objectives date={date} history />
          <p className="card flex justify-between">
            Total istighfar <span className="text-emerald">{istighfar}</span>
          </p>

          <section className="flex flex-col gap-2">
            <h2 className="text-lg">Écarts</h2>
            {!day.incidents.length && <p className="text-sm text-muted">Aucun écart enregistré.</p>}
            {day.incidents.map((i) => (
              <div key={i.id} className="card flex flex-col gap-3 p-3">
                <div className="flex items-center gap-2">
                  <div className="flex-1">
                    <p>
                      {i.time} · {label(i.category, settings.discreet)}
                    </p>
                    <p className="text-sm text-muted">{i.triggers.map((t) => TRIGGER_NAMES[t]).join(', ')}</p>
                  </div>
                  <button type="button" aria-label={`Modifier l’écart de ${i.time}`} aria-expanded={editing === i.id} onClick={() => setEditing(editing === i.id ? undefined : i.id)} className="btn size-11 px-0">
                    <Pencil aria-hidden="true" className="size-4" />
                  </button>
                  <button type="button" aria-label={`Supprimer l’écart de ${i.time}`} onClick={() => void deleteIncident(i.id).then((undo) => toast('Écart supprimé', undo))} className="btn size-11 px-0">
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
                {editing === i.id && (
                  <IncidentForm
                    discreet={settings.discreet}
                    initial={i}
                    onSave={async (time, category, triggers) => {
                      await updateIncident(i.id, time, category, triggers)
                      setEditing(undefined)
                    }}
                  />
                )}
              </div>
            ))}
            {date <= localDate() && (
              <button type="button" className="btn" aria-expanded={adding} onClick={() => setAdding(!adding)}>
                {adding ? 'Annuler l’ajout' : 'Ajouter un écart'}
              </button>
            )}
            {adding && (
              <div className="card flex flex-col gap-3 p-3">
                <IncidentForm
                  discreet={settings.discreet}
                  initial={{ time: '', triggers: [] }}
                  onSave={async (time, category, triggers) => {
                    if (date === localDate() && time > localTime()) return alert('Cette heure n’est pas encore passée.')
                    await addIncident(date, time, category, triggers)
                    setAdding(false)
                  }}
                />
              </div>
            )}
          </section>

          <section className="flex flex-col gap-1">
            <h2 className="text-lg">Envies surmontées</h2>
            {!day.urgeWins.length && <p className="text-sm text-muted">Aucune.</p>}
            <div className="flex flex-wrap gap-2">
              {day.urgeWins.map((w) => (
                <button key={w.id} type="button" aria-label={`Retirer l’envie surmontée de ${w.time}`} onClick={() => confirm('Retirer cette envie surmontée ?') && void deleteUrgeWin(w.id)} className="btn text-sm">
                  {w.time} ✕
                </button>
              ))}
              {date <= localDate() && (
                <button type="button" className="btn text-sm text-muted" onClick={() => void addUrgeWin(date, date === localDate() ? localTime() : '12:00')}>
                  Ajouter une envie surmontée
                </button>
              )}
            </div>
          </section>

          <label className="flex flex-col gap-2 font-serif text-lg">
            Note du jour
            {/* Non contrôlé : le curseur ne saute pas pendant l'enregistrement. */}
            <textarea
              defaultValue={day.dayLogs[0]?.note}
              onChange={(e) => void saveDayText(date, { note: e.target.value })}
              rows={4}
              className="rounded-xl border border-line bg-surface2 p-3 font-sans text-base"
            />
          </label>
        </>
      )}
    </Sheet>
  )
}

import { useState } from 'react'
import { addIncident, deleteIncident, markRepented } from '../db/actions.ts'
import { dateOfPastTime, localDate, localTime } from '../lib/date.ts'
import { IncidentForm } from './IncidentForm.tsx'
import { Sheet } from './Sheet.tsx'

export function IncidentSheet({ discreet, repenting: initial = false, onClose }: { discreet: boolean; repenting?: boolean; onClose: () => void }) {
  const [time] = useState(() => localTime())
  const [savedId, setSavedId] = useState<number>()
  const [repenting, setRepenting] = useState(initial)

  if (repenting)
    return (
      <Sheet title="Repentir & Reprise" full onClose={onClose}>
        <p className="text-lg">Un écart n’efface pas vos efforts. Respirez, la porte reste ouverte.</p>
        <ol className="card flex list-inside list-decimal flex-col gap-3">
          <li>Faites vos ablutions.</li>
          <li>Priez deux rak’a de repentir.</li>
          <li>Demandez pardon, avec sincérité.</li>
          <li>Reprenez à la prochaine prière ou au prochain objectif.</li>
        </ol>
        <button type="button" className="btn min-h-14 bg-emerald text-bg" onClick={onClose}>
          Je reprends
        </button>
      </Sheet>
    )

  if (savedId !== undefined)
    return (
      <Sheet title="Enregistré" onClose={onClose}>
        <p className="text-muted">La journée continue : vos prières et vos objectifs comptent toujours.</p>
        <button type="button" className="btn min-h-14 bg-emerald text-bg" onClick={() => {
            void markRepented(savedId)
            setRepenting(true)
          }}>
          Repentir & Reprise
        </button>
        <button
          type="button"
          className="min-h-11 text-sm text-muted underline"
          onClick={async () => {
            await deleteIncident(savedId)
            setSavedId(undefined)
          }}
        >
          Annuler cet enregistrement
        </button>
      </Sheet>
    )

  return (
    <Sheet title="Enregistrer un écart" onClose={onClose}>
      <IncidentForm
        discreet={discreet}
        initial={{ time, triggers: [] }}
        hint={(t) => (dateOfPastTime(t) !== localDate() ? 'Sera daté d’hier.' : undefined)}
        onSave={async (t, category, triggers) => setSavedId(await addIncident(dateOfPastTime(t), t, category, triggers))}
      />
    </Sheet>
  )
}

import { useState } from 'react'
import { loadDemo, purgeDemo } from '../db/demo.ts'
import { saveSettings } from '../db/db.ts'

export function AdvancedSettings({ prayersRequired = 5 }: { prayersRequired?: number }) {
  const [message, setMessage] = useState('')
  return (
    <details className="card">
      <summary className="min-h-11 content-center font-serif text-lg">Avancé</summary>
      <div className="mt-3 flex flex-col gap-3">
        <label className="flex flex-col gap-1 text-sm">
          Journée réussie : prières non manquées requises
          <select value={prayersRequired} onChange={(e) => saveSettings({ prayersRequired: Number(e.target.value) })} className="min-h-11 rounded-xl border border-line bg-surface2 px-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button type="button" className="btn" onClick={async () => setMessage(`${await loadDemo()} jours fictifs ajoutés.`)}>
          Charger 21 jours factices (démo)
        </button>
        <button
          type="button"
          className="btn"
          onClick={async () => {
            await purgeDemo()
            setMessage('Données de démo purgées.')
          }}
        >
          Purger uniquement les données de démo
        </button>
        <p role="status" className="text-sm">
          {message}
        </p>
      </div>
    </details>
  )
}

import { Summary } from './Summary.tsx'
import { useState } from 'react'
import { loadDemo, purgeDemo } from '../db/demo.ts'

export function AdvancedSettings() {
  const [message, setMessage] = useState('')
  return (
    <details className="card">
      <Summary title="Avancé" />
      <div className="mt-3 flex flex-col gap-3">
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

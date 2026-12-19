import { useState } from 'react'
import { pickRandom, urgePool } from '../lib/hadiths.ts'
import { HadithCard } from './HadithCard.tsx'

/** Rappel court pour un moment difficile, avec « Autre rappel ». */
export function Reminder() {
  const pool = urgePool()
  const [hadith, setHadith] = useState(() => pickRandom(pool))
  if (!hadith) return null
  return (
    <div className="flex flex-col gap-2">
      {/* `key` : la note ouverte ne passe pas d'un hadith à l'autre. */}
      <HadithCard key={hadith.id} hadith={hadith} manuscript />
      {pool.length > 1 && (
        <button type="button" className="btn" onClick={() => setHadith(pickRandom(pool, hadith.id))}>
          Autre rappel
        </button>
      )}
    </div>
  )
}

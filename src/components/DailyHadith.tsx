import { useState } from 'react'
import { dailyHadith } from '../lib/hadiths.ts'
import { HadithCard } from './HadithCard.tsx'
import { Sheet } from './Sheet.tsx'

export function DailyHadith({ date }: { date: string }) {
  const [open, setOpen] = useState(false)
  const h = dailyHadith(date)
  if (!h) return null
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="card flex flex-col gap-2 text-left">
        <span className="text-sm text-gold">Hadith du jour{h.a_verifier ? ' · à vérifier' : ''}</span>
        <span className="line-clamp-3 font-serif text-lg">{h.texte_fr}</span>
        <span className="text-xs text-muted">{h.recueil}</span>
      </button>
      {open && (
        <Sheet title="Hadith du jour" full onClose={() => setOpen(false)}>
          <HadithCard hadith={h} manuscript />
        </Sheet>
      )}
    </>
  )
}

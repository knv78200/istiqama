import { Heart } from 'lucide-react'
import { useState } from 'react'
import { toggleFavorite } from '../db/actions.ts'
import { useSettings } from '../db/db.ts'
import { cleanReference, dailyHadith, MOOD_NAMES } from '../lib/hadiths.ts'
import { toast } from '../lib/toast.ts'
import { HadithCard } from './HadithCard.tsx'
import { Sheet } from './Sheet.tsx'

export function DailyHadith({ date }: { date: string }) {
  const [open, setOpen] = useState(false)
  const favorites = useSettings()?.favorites
  const h = dailyHadith(date)
  if (!h) return null
  const favorite = favorites?.includes(h.id) ?? false
  return (
    <section aria-label="Hadith du jour" className="card flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-gold">
          Hadith du jour · {MOOD_NAMES[h.mood]}
          {h.a_verifier ? ' · à vérifier' : ''}
        </p>
        <button
          type="button"
          aria-label="Favori"
          aria-pressed={favorite}
          onClick={() => void toggleFavorite(h.id).then((undo) => toast(favorite ? 'Retiré des favoris' : 'Ajouté aux favoris', undo))}
          className="flex size-11 items-center justify-center text-muted"
        >
          <Heart aria-hidden="true" className={`size-5 ${favorite ? 'fill-gold text-gold' : ''}`} />
        </button>
      </div>
      <p className={`font-serif text-lg whitespace-pre-line ${h.texte_fr.length > 280 ? 'line-clamp-5' : ''}`}>{h.texte_fr}</p>
      <p className="text-xs text-muted">{cleanReference(h)}</p>
      <button type="button" className="btn text-sm" onClick={() => setOpen(true)}>
        Lire en entier
      </button>
      {open && (
        <Sheet title="Hadith du jour" full onClose={() => setOpen(false)}>
          <HadithCard hadith={h} manuscript />
        </Sheet>
      )}
    </section>
  )
}

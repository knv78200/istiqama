import { useLiveQuery } from 'dexie-react-hooks'
import { Heart, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { saveHadithNote, toggleFavorite } from '../db/actions.ts'
import { db, useSettings } from '../db/db.ts'
import { toast } from '../lib/toast.ts'
import type { Hadith } from '../types/hadith.ts'

export function HadithCard({ hadith: h, manuscript }: { hadith: Hadith; manuscript?: boolean }) {
  const favorite = useSettings()?.favorites?.includes(h.id) ?? false
  // `null` : chargé, sans note. `undefined` : pas encore chargé.
  const note = useLiveQuery(async () => (await db.hadithNotes.where('hadithId').equals(h.id).first()) ?? null, [h.id])
  const [open, setOpen] = useState(false)

  return (
    <article className={manuscript ? 'flex flex-col gap-4 rounded-2xl border-4 border-double border-gold/60 bg-surface1 p-5 text-center' : 'card flex flex-col gap-3'}>
      {h.a_verifier && <p className="text-xs font-medium text-partielle">À vérifier</p>}
      <h3 className="text-sm text-gold">{h.titre_court}</h3>
      <p className="font-serif text-xl leading-relaxed whitespace-pre-line">{h.texte_fr}</p>
      <p className="text-sm text-muted">
        {h.recueil} · {h.reference}
      </p>
      <p className={`flex flex-wrap gap-1.5 text-xs text-muted ${manuscript ? 'justify-center' : ''}`}>
        {h.tags.map((t) => (
          <span key={t} className="rounded-full border border-line px-2 py-0.5">
            {t}
          </span>
        ))}
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" aria-pressed={favorite} onClick={() => void toggleFavorite(h.id).then((undo) => toast(favorite ? 'Retiré des favoris' : 'Ajouté aux favoris', undo))} className="btn flex-1 text-sm">
          <Heart aria-hidden="true" className={`size-4 ${favorite ? 'fill-gold text-gold' : ''}`} /> Favori
        </button>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="btn flex-1 text-sm whitespace-nowrap">
          <NotebookPen aria-hidden="true" className="size-4" /> {note ? 'Ma note' : 'Ajouter une note'}
        </button>
      </div>
      {open && note !== undefined && (
        <textarea
          aria-label={`Note personnelle : ${h.titre_court}`}
          defaultValue={note?.text}
          onChange={(e) => void saveHadithNote(h.id, e.target.value)}
          rows={3}
          autoFocus
          className="rounded-xl border border-line bg-surface2 p-3 text-left"
        />
      )}
    </article>
  )
}

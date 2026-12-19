import { useLiveQuery } from 'dexie-react-hooks'
import { Copy, Heart, Maximize2, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { saveHadithNote, toggleFavorite } from '../db/actions.ts'
import { db, useSettings } from '../db/db.ts'
import { MOOD_NAMES, TAG_NAMES } from '../lib/hadiths.ts'
import { toast } from '../lib/toast.ts'
import type { Hadith } from '../types/hadith.ts'
import { Sheet } from './Sheet.tsx'

export const HADITH_SIZES = ['text-lg', 'text-xl', 'text-2xl']
const action = 'flex size-11 items-center justify-center rounded-xl text-muted'

export function HadithCard({ hadith: h, manuscript }: { hadith: Hadith; manuscript?: boolean }) {
  const settings = useSettings()
  const favorite = settings?.favorites?.includes(h.id) ?? false
  // `null` : chargé, sans note. `undefined` : pas encore chargé.
  const note = useLiveQuery(async () => (await db.hadithNotes.where('hadithId').equals(h.id).first()) ?? null, [h.id])
  const [open, setOpen] = useState(false)
  const [focus, setFocus] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${h.texte_fr}\n\n${h.reference}${h.source_url ? `\n${h.source_url}` : ''}`)
      toast('Hadith copié')
    } catch {
      toast('Copie refusée par le navigateur')
    }
  }

  return (
    <article className={manuscript ? 'flex flex-col gap-4 rounded-2xl border-4 border-double border-gold/60 bg-surface1 p-5 text-center' : 'card flex flex-col gap-3'}>
      {h.a_verifier && <p className="text-xs font-medium text-partielle">À vérifier</p>}
      <div className="flex flex-col gap-1">
        <h3 className="text-sm text-gold">{h.titre_court}</h3>
        <div className={`flex items-center gap-1 ${manuscript ? 'justify-center' : ''}`}>
          <span className="mr-auto rounded-full border border-line px-2 py-0.5 text-xs text-muted">{MOOD_NAMES[h.mood]}</span>
          <button type="button" aria-label="Favori" aria-pressed={favorite} className={action} onClick={() => void toggleFavorite(h.id).then((undo) => toast(favorite ? 'Retiré des favoris' : 'Ajouté aux favoris', undo))}>
            <Heart aria-hidden="true" className={`size-5 ${favorite ? 'fill-gold text-gold' : ''}`} />
          </button>
          <button type="button" aria-label="Copier" className={action} onClick={copy}>
            <Copy aria-hidden="true" className="size-5" />
          </button>
          <button type="button" aria-label={note ? 'Ma note' : 'Ajouter une note'} aria-expanded={open} className={`${action} relative`} onClick={() => setOpen(!open)}>
            <NotebookPen aria-hidden="true" className="size-5" />
            {note && <span aria-hidden="true" className="absolute top-2 right-2 size-2 rounded-full bg-gold" />}
          </button>
          {!manuscript && (
            <button type="button" aria-label="Lire en focus" className={action} onClick={() => setFocus(true)}>
              <Maximize2 aria-hidden="true" className="size-5" />
            </button>
          )}
        </div>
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
      <p className={`font-serif leading-relaxed whitespace-pre-line ${HADITH_SIZES[settings?.hadithSize ?? 1]}`}>{h.texte_fr}</p>
      <p className="text-sm text-muted">
        {h.recueil} · {h.reference}
      </p>
      {h.source_url && (
        <a href={h.source_url} target="_blank" rel="noopener noreferrer" className="min-h-11 content-center text-sm text-emerald underline">
          Source : {new URL(h.source_url).hostname.replace('www.', '')}
        </a>
      )}
      <p className={`flex flex-wrap gap-1.5 text-xs text-muted ${manuscript ? 'justify-center' : ''}`}>
        {h.tags.map((t) => (
          <span key={t} className="rounded-full border border-line px-2 py-0.5">
            {TAG_NAMES[t] ?? t}
          </span>
        ))}
      </p>
      {focus && (
        <Sheet title="Lecture" full onClose={() => setFocus(false)}>
          <HadithCard hadith={h} manuscript />
        </Sheet>
      )}
    </article>
  )
}

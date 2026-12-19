import { Shuffle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { HadithCard } from '../components/HadithCard.tsx'
import { Reminder } from '../components/Reminder.tsx'
import { Sheet } from '../components/Sheet.tsx'
import type { Settings } from '../db/schema.ts'
import { HADITHS, MOOD_NAMES, pickRandom, searchHadiths } from '../lib/hadiths.ts'
import { MOODS, RECUEILS, type Hadith, type Mood, type Recueil } from '../types/hadith.ts'

const PAGE = 30
const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full border px-4 text-sm ${on ? 'border-gold bg-surface2 text-gold' : 'border-line text-muted'}`
const field = 'min-h-11 w-full rounded-xl border border-line bg-surface2 px-3'

export function Hadiths({ settings }: { settings: Settings }) {
  const [query, setQuery] = useState('')
  const [mood, setMood] = useState<Mood>()
  const [recueil, setRecueil] = useState<Recueil | ''>('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [limit, setLimit] = useState(PAGE)
  const [sheet, setSheet] = useState<Hadith | 'rappel'>()

  const results = searchHadiths(HADITHS, query).filter(
    (h) => (!mood || h.mood === mood) && (!recueil || h.recueil === recueil) && (!favoritesOnly || settings.favorites?.includes(h.id)),
  )
  const filter = (apply: () => void) => {
    apply()
    setLimit(PAGE)
  }

  return (
    <div className="flex flex-col gap-3">
      <input type="search" aria-label="Rechercher un hadith" placeholder="Rechercher…" value={query} onChange={(e) => filter(() => setQuery(e.target.value))} className={field} />

      <div role="group" aria-label="Filtrer par besoin" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button type="button" aria-pressed={!mood && !favoritesOnly} onClick={() => filter(() => (setMood(undefined), setFavoritesOnly(false)))} className={chip(!mood && !favoritesOnly)}>
          Tous
        </button>
        <button type="button" aria-pressed={favoritesOnly} onClick={() => filter(() => setFavoritesOnly(!favoritesOnly))} className={chip(favoritesOnly)}>
          Favoris
        </button>
        {MOODS.map((m) => (
          <button key={m} type="button" aria-pressed={mood === m} onClick={() => filter(() => setMood(mood === m ? undefined : m))} className={chip(mood === m)}>
            {MOOD_NAMES[m]}
          </button>
        ))}
      </div>

      <select aria-label="Filtrer par recueil" value={recueil} onChange={(e) => filter(() => setRecueil(e.target.value as Recueil | ''))} className={field}>
        <option value="">Tous les recueils</option>
        {RECUEILS.map((r) => (
          <option key={r}>{r}</option>
        ))}
      </select>

      <button type="button" className="btn min-h-12 bg-emerald text-bg" onClick={() => setSheet('rappel')}>
        <Sparkles aria-hidden="true" className="size-4" /> J’ai besoin d’un rappel maintenant
      </button>
      <button type="button" className="btn disabled:opacity-40" disabled={!results.length} onClick={() => setSheet(pickRandom(results))}>
        <Shuffle aria-hidden="true" className="size-4" /> Tirage aléatoire
      </button>

      <p role="status" className="text-sm text-muted">
        {results.length ? `${results.length} résultat${results.length > 1 ? 's' : ''}` : 'Aucun hadith ne correspond.'}
      </p>
      {results.slice(0, limit).map((h) => (
        <HadithCard key={h.id} hadith={h} />
      ))}
      {results.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>
          Afficher plus
        </button>
      )}

      {sheet && (
        <Sheet title={sheet === 'rappel' ? 'Un rappel' : 'Tirage'} full onClose={() => setSheet(undefined)}>
          {sheet === 'rappel' ? <Reminder /> : <HadithCard hadith={sheet} manuscript />}
        </Sheet>
      )}
    </div>
  )
}

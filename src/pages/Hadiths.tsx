import { Shuffle, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { HadithCard } from '../components/HadithCard.tsx'
import { Reminder } from '../components/Reminder.tsx'
import { Sheet } from '../components/Sheet.tsx'
import { saveSettings } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { byRelevance, HADITHS, pickRandom, searchHadiths, supportive, TAG_NAMES } from '../lib/hadiths.ts'
import { RECUEILS, type Hadith, type Recueil } from '../types/hadith.ts'

const PAGE = 20
const chip = (on: boolean) => `min-h-11 shrink-0 rounded-full border px-4 text-sm whitespace-nowrap ${on ? 'border-gold bg-surface2 text-gold' : 'border-line text-muted'}`
const field = 'min-h-11 w-full min-w-0 rounded-xl border border-line bg-surface2 px-3 text-sm'
const SORTS = { pertinence: 'Pertinence', recueil: 'Recueil', favoris: 'Favoris d’abord' }

export function Hadiths({ settings }: { settings: Settings }) {
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string>()
  const [recueil, setRecueil] = useState<Recueil | ''>('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [sort, setSort] = useState<keyof typeof SORTS>('pertinence')
  const [limit, setLimit] = useState(PAGE)
  const [sheet, setSheet] = useState<Hadith | 'rappel'>()

  const favorite = (h: Hadith) => !!settings.favorites?.includes(h.id)
  // Une recherche ou les favoris couvrent tout le recueil, étiquette comprise.
  const base = settings.showFiqh || query || favoritesOnly ? HADITHS : HADITHS.filter(supportive)
  const found = searchHadiths(base, query).filter((h) => (!recueil || h.recueil === recueil) && (!favoritesOnly || favorite(h)))
  const results = found
    .filter((h) => !tag || h.tags.includes(tag))
    .sort((a, b) => (sort === 'recueil' ? a.recueil.localeCompare(b.recueil) : sort === 'favoris' ? +favorite(b) - +favorite(a) : byRelevance(a, b)))
  const filter = (apply: () => void) => {
    apply()
    setLimit(PAGE)
  }

  return (
    <div className="flex flex-col gap-2">
      <input type="search" aria-label="Rechercher un hadith" placeholder="Rechercher…" value={query} onChange={(e) => filter(() => setQuery(e.target.value))} className={field} />

      <div role="group" aria-label="Filtrer par thème" className="carousel -mx-4 pl-4">
        <button type="button" aria-pressed={!tag && !favoritesOnly} onClick={() => filter(() => (setTag(undefined), setFavoritesOnly(false)))} className={chip(!tag && !favoritesOnly)}>
          Tous
        </button>
        <button type="button" aria-pressed={favoritesOnly} onClick={() => filter(() => setFavoritesOnly(!favoritesOnly))} className={chip(favoritesOnly)}>
          Favoris ({settings.favorites?.length ?? 0})
        </button>
        {Object.entries(TAG_NAMES).map(([id, name]) => {
          const n = found.filter((h) => h.tags.includes(id)).length
          return n || tag === id ? (
            <button key={id} type="button" aria-pressed={tag === id} onClick={() => filter(() => setTag(tag === id ? undefined : id))} className={chip(tag === id)}>
              {name} ({n})
            </button>
          ) : null
        })}
      </div>

      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button type="button" className="btn bg-emerald text-bg" onClick={() => setSheet('rappel')}>
          <Sparkles aria-hidden="true" className="size-4" /> Rappel urgent
        </button>
        <button type="button" className="btn disabled:opacity-40" disabled={!results.length} onClick={() => setSheet(pickRandom(results))}>
          <Shuffle aria-hidden="true" className="size-4" /> Aléatoire
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <select aria-label="Filtrer par recueil" value={recueil} onChange={(e) => filter(() => setRecueil(e.target.value as Recueil | ''))} className={field}>
          <option value="">Tous les recueils ({base.length})</option>
          {RECUEILS.map((r) => (
            <option key={r} value={r}>
              {r} ({base.filter((h) => h.recueil === r).length})
            </option>
          ))}
        </select>
        <select aria-label="Trier" value={sort} onChange={(e) => filter(() => setSort(e.target.value as keyof typeof SORTS))} className={field}>
          {Object.entries(SORTS).map(([id, name]) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-muted">
        <input type="checkbox" checked={!!settings.showFiqh} onChange={(e) => void saveSettings({ showFiqh: e.target.checked })} className="size-5 accent-emerald" />
        Inclure les règles d’étiquette et de fiqh
      </label>

      <p role="status" className="text-sm text-muted">
        {results.length ? `${results.length} résultat${results.length > 1 ? 's' : ''}` : 'Aucun hadith ne correspond.'}
      </p>
      {results.slice(0, limit).map((h) => (
        <HadithCard key={h.id} hadith={h} />
      ))}
      {results.length > limit && (
        <button type="button" className="btn" onClick={() => setLimit(limit + PAGE)}>
          Afficher {Math.min(PAGE, results.length - limit)} suivants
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

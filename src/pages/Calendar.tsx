import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { DaySheet } from '../components/DaySheet.tsx'
import type { Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { getDayStatus, monthSummary, splitByDay, type DayStatus, type Snapshot } from '../engine/dayStatus.ts'
import { useClock } from '../lib/clock.ts'
import { localDate, monthGrid } from '../lib/date.ts'
import { usePlan } from '../db/usePlan.ts'
import { isGold } from '../engine/plan.ts'
import { hijriMonths } from '../lib/hijri.ts'
import { percent, pluralize } from '../utils/formatFr.ts'

const STYLES: Record<DayStatus, [string, string]> = {
  reussie: ['Tenue', 'bg-reussie text-bg'],
  partielle: ['Partielle', 'bg-partielle text-bg'],
  ecart: ['Écart', 'bg-ecart text-white'],
  vide: ['Non renseigné', 'bg-vide text-muted'],
}
const VIEWS = [
  ['global', 'Global'],
  ['mosquee', 'Mosquée'],
  ['ecarts', 'Écarts'],
  ['objectifs', 'Objectifs'],
] as const
type View = (typeof VIEWS)[number][0]

const mosqueCount = (d: Snapshot) => d.prayerLogs.filter((p) => p.status === 'mosquee').length
const doneCount = (d: Snapshot) => d.objectiveLogs.filter((l) => l.done).length

/** Couleur et mention d'une case selon la vue ; l'intensité suit la valeur. */
function paint(view: View, day: Snapshot, status: DayStatus): { style: string; opacity?: number; text: string } {
  if (view === 'global' || status === 'vide') return { style: STYLES[status][1], text: STYLES[status][0] }
  if (view === 'ecarts') {
    const n = day.incidents.length
    return n ? { style: 'bg-ecart text-white', text: pluralize(n, 'écart', 'écarts') } : { style: 'bg-surface2 text-ink', text: 'aucun écart' }
  }
  const n = view === 'mosquee' ? mosqueCount(day) : doneCount(day)
  const max = view === 'mosquee' ? 5 : Math.max(1, day.objectives.filter((o) => o.active).length)
  const text = view === 'mosquee' ? `${n} sur 5 à la mosquée` : pluralize(n, 'objectif validé', 'objectifs validés')
  return { style: 'bg-emerald text-ink', opacity: 0.12 + 0.88 * Math.min(1, n / max), text }
}

export function Calendar({ settings }: { settings: Settings }) {
  const today = useClock(localDate)
  // Décalage en mois par rapport au mois courant.
  const [offset, setOffset] = useState(0)
  const [view, setView] = useState<View>('global')
  const [selected, setSelected] = useState<string>()
  const [open, setOpen] = useState(false)
  const { first, lead, days } = monthGrid(+today.slice(0, 4), +today.slice(5, 7) - 1 + offset)
  const month = useLiveQuery(() => loadSnapshot(days[0], days.at(-1)!), [days[0]])
  const plan = usePlan(today)?.plan
  const day = month && splitByDay({ ...month, planStart: settings.planStart })
  const golden = (date: string) => {
    if (!day || !plan || !settings.planStart || date < settings.planStart) return false
    const { levels, phase } = plan.at(date)
    return isGold(date, day(date), levels, phase)
  }
  const statuses = days.map((d) => (day ? getDayStatus(d, day(d)) : 'vide'))
  const summary = monthSummary(statuses)
  const chosen = selected && days.includes(selected) && day ? day(selected) : undefined
  const move = (next: number) => {
    setOffset(next)
    setSelected(undefined)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Mois précédent" onClick={() => move(offset - 1)} className="btn size-11 px-0">
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <div className="min-w-0 flex-1 text-center">
          <h2 aria-live="polite" className="text-lg first-letter:uppercase">
            {first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
          </h2>
          <p className="text-xs text-balance text-muted">{hijriMonths(first, settings.hijriOffset)}</p>
        </div>
        <button type="button" aria-label="Mois suivant" disabled={offset >= 0} onClick={() => move(offset + 1)} className="btn size-11 px-0 disabled:opacity-30">
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>
      {offset !== 0 && (
        <button type="button" className="btn self-center rounded-full text-sm" onClick={() => move(0)}>
          Aujourd’hui
        </button>
      )}

      <div role="group" aria-label="Vue" className="grid grid-cols-4 gap-1">
        {VIEWS.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => setView(id)} className={`min-h-11 rounded-xl border text-sm ${view === id ? 'border-gold text-gold' : 'border-line text-muted'}`}>
            {name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-center">
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, i) => (
          <span key={i} aria-hidden="true" className="text-xs text-muted">
            {d}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={i} />
        ))}
        {days.map((date, i) => {
          const data = day?.(date)
          const future = date > today
          const gold = view === 'global' && statuses[i] === 'reussie' && golden(date)
          const cell = gold ? { style: 'btn-gold', text: 'Réussie', opacity: undefined } : data ? paint(view, data, statuses[i]) : { style: 'bg-vide', text: '', opacity: undefined }
          const mosque = !!data && mosqueCount(data) > 0
          const won = !!data?.urgeWins.length
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              onClick={() => setSelected(date)}
              aria-current={date === today ? 'date' : undefined}
              aria-pressed={selected === date}
              aria-label={future ? `${+date.slice(8)}, à venir` : `${+date.slice(8)}, ${cell.text}${mosque ? ', prière à la mosquée' : ''}${won ? ', envie surmontée' : ''}`}
              className={`relative flex aspect-square min-h-11 items-center justify-center rounded-lg text-sm font-medium transition active:scale-95 ${future ? 'border border-dashed border-line text-muted opacity-40' : ''} ${date === today ? 'ring-2 ring-gold shadow-[0_0_10px] shadow-gold/50' : ''} ${selected === date && date !== today ? 'ring-2 ring-ink/60' : ''}`}
            >
              {!future && <span aria-hidden="true" className={`absolute inset-0 rounded-lg ${cell.style}`} style={{ opacity: cell.opacity }} />}
              <span className={`relative ${!future && (statuses[i] === 'reussie' || statuses[i] === 'partielle') && view === 'global' ? 'text-bg' : ''}`}>{+date.slice(8)}</span>
              {mosque && <span aria-hidden="true" className="absolute top-1 right-1 size-2 rounded-full bg-emerald ring-1 ring-ink" />}
              {won && <span aria-hidden="true" className="absolute right-1 bottom-1 size-2 rounded-full bg-gold ring-1 ring-bg" />}
            </button>
          )
        })}
      </div>

      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted">
        {view === 'global' &&
          Object.values(STYLES).map(([name, style]) => (
            <li key={name} className="flex items-center gap-1.5">
              <span className={`size-3 rounded ${style}`} /> {name}
            </li>
          ))}
        {view === 'global' && (
          <li className="flex items-center gap-1.5">
            <span className="btn-gold size-3 rounded" /> Réussie
          </li>
        )}
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-emerald ring-1 ring-ink" /> Mosquée
        </li>
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-gold" /> Envie surmontée
        </li>
      </ul>

      <dl className="card grid grid-cols-4 p-3 text-center">
        {[
          ['Tenues', summary.reussie],
          ['Partielles', summary.partielle],
          ['Écarts', summary.ecart],
          ['Sans écart', percent(summary.cleanRate)],
        ].map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-xs text-muted">{name}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-center text-sm text-muted">
        Prières à la mosquée : {month ? mosqueCount(month) : 0} · Envies surmontées : {month?.urgeWins.length ?? 0}
      </p>

      {selected && chosen ? (
        <section aria-label="Aperçu du jour" className="card flex flex-col gap-2">
          <p className="font-serif first-letter:uppercase">
            {new Date(`${selected}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <p className="text-sm text-muted">
            {pluralize(chosen.prayerLogs.filter((p) => p.status !== 'manquee').length, 'prière accomplie', 'prières accomplies')} · {mosqueCount(chosen)} à la mosquée ·{' '}
            {pluralize(doneCount(chosen), 'objectif', 'objectifs')} · {pluralize(chosen.incidents.length, 'écart', 'écarts')}
          </p>
          <button type="button" className="btn" onClick={() => setOpen(true)}>
            Voir et modifier
          </button>
        </section>
      ) : (
        <p className="text-center text-sm text-muted">Touchez une date pour voir ou modifier le détail.</p>
      )}

      {open && selected && <DaySheet date={selected} settings={settings} onClose={() => setOpen(false)} />}
    </div>
  )
}

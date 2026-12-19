import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { DaySheet } from '../components/DaySheet.tsx'
import type { Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { getDayStatus, monthSummary, type DayStatus } from '../engine/dayStatus.ts'
import { useClock } from '../lib/clock.ts'
import { localDate, monthGrid } from '../lib/date.ts'

const STYLES: Record<DayStatus, [string, string]> = {
  reussie: ['Réussie', 'bg-reussie text-bg'],
  partielle: ['Partielle', 'bg-partielle text-bg'],
  ecart: ['Écart', 'bg-ecart text-ink'],
  vide: ['Vide', 'bg-vide text-ink'],
}

export function Calendar({ settings }: { settings: Settings }) {
  const today = useClock(localDate)
  // Décalage en mois par rapport au mois courant.
  const [offset, setOffset] = useState(0)
  const [selected, setSelected] = useState<string>()
  const { first, lead, days } = monthGrid(+today.slice(0, 4), +today.slice(5, 7) - 1 + offset)
  const month = useLiveQuery(() => loadSnapshot(days[0], days.at(-1)!), [days[0]])
  const statuses = days.map((d) => (month ? getDayStatus(d, month) : 'vide'))
  const summary = monthSummary(statuses)

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <button type="button" aria-label="Mois précédent" onClick={() => setOffset(offset - 1)} className="btn size-11 px-0">
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <h2 aria-live="polite" className="flex-1 text-center text-lg first-letter:uppercase">
          {first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}
        </h2>
        <button type="button" aria-label="Mois suivant" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} className="btn size-11 px-0 disabled:opacity-30">
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      <dl className="card grid grid-cols-4 p-3 text-center">
        {[
          ['Réussies', summary.reussie],
          ['Partielles', summary.partielle],
          ['Écarts', summary.ecart],
          ['Sans écart', summary.cleanRate === undefined ? '—' : `${summary.cleanRate} %`],
        ].map(([name, value]) => (
          <div key={name} className="flex flex-col-reverse">
            <dt className="text-xs text-muted">{name}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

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
          const status = statuses[i]
          const mosque = month?.prayerLogs.some((p) => p.date === date && p.status === 'mosquee')
          const won = month?.urgeWins.some((w) => w.date === date)
          const future = date > today
          return (
            <button
              key={date}
              type="button"
              disabled={future}
              onClick={() => setSelected(date)}
              aria-current={date === today ? 'date' : undefined}
              aria-label={`${+date.slice(8)}, ${STYLES[status][0]}${mosque ? ', prière à la mosquée' : ''}${won ? ', envie surmontée' : ''}`}
              className={`relative flex aspect-square min-h-11 items-center justify-center rounded-lg text-sm font-medium transition active:scale-95 ${future ? 'text-muted opacity-40' : STYLES[status][1]} ${date === today ? 'outline-2 outline-ink' : ''}`}
            >
              {+date.slice(8)}
              {(mosque || won) && <span className="absolute bottom-1 size-1.5 rounded-full bg-gold ring-1 ring-bg" />}
            </button>
          )
        })}
      </div>

      <ul className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs text-muted">
        {Object.values(STYLES).map(([name, style]) => (
          <li key={name} className="flex items-center gap-1.5">
            <span className={`size-3 rounded ${style}`} /> {name}
          </li>
        ))}
        <li className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-gold" /> Mosquée ou envie surmontée
        </li>
      </ul>

      <button
        type="button"
        className="btn"
        onClick={() => {
          setOffset(0)
          setSelected(today)
        }}
      >
        Aujourd’hui
      </button>

      {selected && <DaySheet date={selected} settings={settings} onClose={() => setSelected(undefined)} />}
    </div>
  )
}

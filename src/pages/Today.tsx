import { useLiveQuery } from 'dexie-react-hooks'
import { NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { BackupBanner } from '../components/BackupBanner.tsx'
import { DayClose } from '../components/DayClose.tsx'
import { DayGoals } from '../components/DayGoals.tsx'
import { DayState } from '../components/DayState.tsx'
import { FastCard } from '../components/FastCard.tsx'
import { Help } from '../components/Help.tsx'
import { IncidentSheet } from '../components/IncidentSheet.tsx'
import { NextPrayer } from '../components/NextPrayer.tsx'
import { Objectives } from '../components/Objectives.tsx'
import { Prayers } from '../components/Prayers.tsx'
import { RankCard } from '../components/RankCard.tsx'
import { markRepented } from '../db/actions.ts'
import { db } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { usePlan } from '../db/usePlan.ts'
import { IMPOSED, IMPOSED_KEYS, mondayOf, PHASES } from '../engine/plan.ts'
import { DEFAULT_PREFS } from '../engine/prayers.ts'
import { useClock } from '../lib/clock.ts'
import { listFr, quoteOfDay } from '../lib/daily.ts'
import { localDate, shiftDate } from '../lib/date.ts'
import { number, pluralize } from '../utils/formatFr.ts'

export function Today({ settings }: { settings: Settings }) {
  const date = useClock(localDate)
  const [sheet, setSheet] = useState<'saisie' | 'reprise'>()
  const incidents = useLiveQuery(() => db.incidents.where('date').equals(date).toArray(), [date]) ?? []
  const lastIncident = useLiveQuery(async () => (await db.incidents.orderBy('date').last())?.date ?? null)
  const data = usePlan(date)
  const prefs = settings.prayer ?? DEFAULT_PREFS
  const pending = incidents.find((i) => !i.repented)
  const quote = quoteOfDay(date, settings.discreet)

  const since = lastIncident ?? settings.planStart ?? date
  const clean = Math.max(0, Math.round((new Date(`${date}T12:00`).getTime() - new Date(`${since}T12:00`).getTime()) / 864e5))
  const targets = data ? PHASES[data.plan.phase - 1].mosque : []
  // Paliers montés depuis la semaine dernière.
  const before = data?.plan.at(shiftDate(mondayOf(date), -1)).levels
  const risen = data && before ? IMPOSED_KEYS.filter((k) => data.plan.levels[k] > before[k]) : []

  return (
    <div className="flex flex-col gap-3">
      <header className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted first-letter:uppercase">{new Date(`${date}T12:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1 className="text-3xl">Salam 👋</h1>
        </div>
        <p className="btn-gold shrink-0 rounded-full px-3 py-1.5 text-sm font-bold">🌙 {pluralize(clean, 'jour', 'jours')}</p>
      </header>
      <BackupBanner lastBackupAt={settings.lastBackupAt} />
      <NextPrayer prefs={prefs} hijriOffset={settings.hijriOffset} targets={targets} />
      <figure className="card">
        <blockquote className="leading-relaxed">« {quote.t} »</blockquote>
        <figcaption className="mt-2 text-sm text-muted">{quote.r}</figcaption>
      </figure>
      {risen.length > 0 && (
        <p className="rounded-[20px] border border-gold px-4 py-3 text-sm text-gold">
          Nouveau palier cette semaine : {listFr(risen.map((k) => `${IMPOSED[k].label} ${number(data!.plan.levels[k])}`))}.
        </p>
      )}

      <section aria-label="Mes prières">
        <h2 className="section-title">
          Mes prières
          <Help topic="prieres" />
        </h2>
        <Prayers date={date} prefs={prefs} targets={targets} />
      </section>
      <DayGoals date={date} />
      <FastCard date={date} />
      <DayState date={date} />
      <Objectives date={date} />

      {incidents.length > 0 && (
        <p className="text-center text-sm text-muted">{pluralize(incidents.length, 'écart noté', 'écarts notés')} aujourd’hui. La porte reste ouverte.</p>
      )}
      {pending && (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            void markRepented(pending.id)
            setSheet('reprise')
          }}
        >
          Repentir &amp; Reprise
        </button>
      )}
      <button type="button" className="btn text-sm text-muted" onClick={() => setSheet('saisie')}>
        <NotebookPen aria-hidden="true" className="size-4" /> Enregistrer un écart
      </button>

      <DayClose date={date} />
      <RankCard date={date} />

      {sheet && <IncidentSheet discreet={settings.discreet} repenting={sheet === 'reprise'} onClose={() => setSheet(undefined)} />}
    </div>
  )
}

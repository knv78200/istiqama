import { useLiveQuery } from 'dexie-react-hooks'
import { NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { BackupBanner } from '../components/BackupBanner.tsx'
import { DailyHadith } from '../components/DailyHadith.tsx'
import { DayClose } from '../components/DayClose.tsx'
import { IncidentSheet } from '../components/IncidentSheet.tsx'
import { NextPrayer } from '../components/NextPrayer.tsx'
import { Objectives } from '../components/Objectives.tsx'
import { Prayers } from '../components/Prayers.tsx'
import { Proposals } from '../components/Proposals.tsx'
import { RankCard } from '../components/RankCard.tsx'
import { markRepented } from '../db/actions.ts'
import { db } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { DEFAULT_PREFS } from '../engine/prayers.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'
import { pluralize } from '../utils/formatFr.ts'

export function Today({ settings }: { settings: Settings }) {
  const date = useClock(localDate)
  const [sheet, setSheet] = useState<'saisie' | 'reprise'>()
  const incidents = useLiveQuery(() => db.incidents.where('date').equals(date).toArray(), [date]) ?? []
  const prefs = settings.prayer ?? DEFAULT_PREFS
  const pending = incidents.find((i) => !i.repented)

  return (
    <div className="flex flex-col gap-4">
      <BackupBanner lastBackupAt={settings.lastBackupAt} />
      <RankCard date={date} />
      <NextPrayer prefs={prefs} hijriOffset={settings.hijriOffset} />
      <Prayers date={date} prefs={prefs} />
      <Proposals date={date} dismissed={settings.dismissed} />
      <Objectives date={date} />

      {incidents.length > 0 && (
        <p className="text-center text-sm text-muted">{pluralize(incidents.length, 'écart noté', 'écarts notés')} aujourd’hui. La porte reste ouverte.</p>
      )}
      {pending && (
        <button
          type="button"
          className="btn bg-emerald text-bg"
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

      <DailyHadith date={date} />
      <DayClose date={date} />

      {sheet && <IncidentSheet discreet={settings.discreet} repenting={sheet === 'reprise'} onClose={() => setSheet(undefined)} />}
    </div>
  )
}

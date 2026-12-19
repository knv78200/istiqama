import { NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { BackupBanner } from '../components/BackupBanner.tsx'
import { DailyHadith } from '../components/DailyHadith.tsx'
import { IncidentSheet } from '../components/IncidentSheet.tsx'
import { NextPrayer } from '../components/NextPrayer.tsx'
import { Objectives } from '../components/Objectives.tsx'
import { Prayers } from '../components/Prayers.tsx'
import { Proposals } from '../components/Proposals.tsx'
import { RankCard } from '../components/RankCard.tsx'
import type { Settings } from '../db/schema.ts'
import { DEFAULT_PREFS } from '../engine/prayers.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'

export function Today({ settings }: { settings: Settings }) {
  const date = useClock(localDate)
  const [sheet, setSheet] = useState<'incident'>()
  const prefs = settings.prayer ?? DEFAULT_PREFS
  const close = () => setSheet(undefined)

  return (
    <div className="flex flex-col gap-5">
      <RankCard date={date} />
      <NextPrayer prefs={prefs} />
      <BackupBanner lastBackupAt={settings.lastBackupAt} />
      <Prayers date={date} prefs={prefs} />
      <Proposals date={date} dismissed={settings.dismissed} />
      <Objectives date={date} />
      <DailyHadith date={date} />

      <button type="button" className="btn text-sm text-muted" onClick={() => setSheet('incident')}>
        <NotebookPen aria-hidden="true" className="size-4" /> Enregistrer un écart
      </button>

      {sheet === 'incident' && <IncidentSheet discreet={settings.discreet} onClose={close} />}
    </div>
  )
}

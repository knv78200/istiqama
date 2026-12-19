import { Flame, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { BackupBanner } from '../components/BackupBanner.tsx'
import { DailyHadith } from '../components/DailyHadith.tsx'
import { IncidentSheet } from '../components/IncidentSheet.tsx'
import { NextPrayer } from '../components/NextPrayer.tsx'
import { Objectives } from '../components/Objectives.tsx'
import { Prayers } from '../components/Prayers.tsx'
import { Proposals } from '../components/Proposals.tsx'
import { RankCard } from '../components/RankCard.tsx'
import { SursautSheet } from '../components/SursautSheet.tsx'
import type { Settings } from '../db/schema.ts'
import { DEFAULT_PREFS } from '../engine/prayers.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'

export function Today({ settings }: { settings: Settings }) {
  const date = useClock(localDate)
  const [sheet, setSheet] = useState<'incident' | 'sursaut'>()
  const prefs = settings.prayer ?? DEFAULT_PREFS
  const close = () => setSheet(undefined)

  return (
    <div className="flex flex-col gap-5 pb-20">
      <RankCard date={date} />
      <NextPrayer prefs={prefs} />
      <BackupBanner lastBackupAt={settings.lastBackupAt} />
      <Prayers date={date} prefs={prefs} />
      <Proposals date={date} dismissed={settings.dismissed} />
      <Objectives date={date} />
      <DailyHadith date={date} />

      {/* Barre d'action à portée du pouce, au-dessus des onglets. */}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4rem+1px)] border-t border-line bg-bg/95">
        <div className="mx-auto flex max-w-md gap-2 px-4 py-2">
          <button type="button" className="btn min-h-12 text-sm text-muted" onClick={() => setSheet('incident')}>
            <NotebookPen aria-hidden="true" className="size-4" /> Enregistrer un écart
          </button>
          <button type="button" className="btn min-h-12 flex-1 bg-emerald text-bg" onClick={() => setSheet('sursaut')}>
            <Flame aria-hidden="true" className="size-5" /> Sursaut
          </button>
        </div>
      </div>

      {sheet === 'incident' && <IncidentSheet discreet={settings.discreet} onClose={close} />}
      {sheet === 'sursaut' && <SursautSheet onClose={close} />}
    </div>
  )
}

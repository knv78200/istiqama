import { useLiveQuery } from 'dexie-react-hooks'
import { HardDriveDownload } from 'lucide-react'
import { hasUserData } from '../db/actions.ts'
import { isBackupStale } from '../lib/date.ts'

export function BackupBanner({ lastBackupAt }: { lastBackupAt?: string }) {
  const hasData = useLiveQuery(hasUserData)
  if (!hasData || !isBackupStale(lastBackupAt)) return null
  return (
    <a href="#profil/sauvegarde" className="flex min-h-11 items-center gap-3 rounded-xl border border-line px-4 py-2 text-sm text-muted">
      <HardDriveDownload aria-hidden="true" className="size-4 shrink-0 text-gold" />
      Aucune sauvegarde depuis plus de 7 jours. Exporter
    </a>
  )
}

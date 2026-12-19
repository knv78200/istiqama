import { lazy, Suspense } from 'react'
import type { Settings } from '../db/schema.ts'
import { Calendar } from './Calendar.tsx'

// Les graphiques pèsent lourd : chargés à la première visite, mis en cache pour le hors-ligne.
const Stats = lazy(() => import('./Stats.tsx'))

export function Progress({ settings }: { settings: Settings }) {
  const stats = location.hash.endsWith('/stats')
  return (
    <div className="flex flex-col gap-3">
      <nav aria-label="Vue des progrès" className="grid grid-cols-2 gap-1 rounded-2xl bg-surface2 p-1">
        {[
          ['#progres', 'Calendrier', !stats],
          ['#progres/stats', 'Statistiques', stats],
        ].map(([href, name, on]) => (
          <a key={String(href)} href={String(href)} aria-current={on ? 'true' : undefined} className={`flex min-h-11 items-center justify-center rounded-xl text-sm font-semibold ${on ? 'bg-surface1 text-ink shadow-sm' : 'text-muted'}`}>
            {name}
          </a>
        ))}
      </nav>
      {stats ? (
        <Suspense fallback={<p className="text-muted">Chargement…</p>}>
          <Stats settings={settings} />
        </Suspense>
      ) : (
        <Calendar settings={settings} />
      )}
    </div>
  )
}

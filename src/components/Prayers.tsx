import { useLiveQuery } from 'dexie-react-hooks'
import { setPrayer } from '../db/actions.ts'
import { db } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerPrefs, type PrayerStatus } from '../db/schema.ts'
import { PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { localTime } from '../lib/date.ts'
import { buzz } from '../lib/haptics.ts'
import { toast } from '../lib/toast.ts'

const STATUSES: [PrayerStatus, string, string, string?][] = [
  ['mosquee', 'Mosquée', 'bg-reussie text-bg'],
  ['maison', 'Maison', 'bg-reussie text-bg', 'à l’heure'],
  ['retard', 'Retard', 'bg-partielle text-bg'],
  ['manquee', 'Manquée', 'bg-ecart text-ink'],
]

export function Prayers({ date, prefs }: { date: string; prefs: PrayerPrefs }) {
  const logs = useLiveQuery(() => db.prayerLogs.where('date').equals(date).toArray(), [date])
  const times = prayerTimes(new Date(`${date}T12:00`), prefs)
  return (
    <section aria-labelledby="titre-prieres" className="flex flex-col gap-2">
      <h2 id="titre-prieres" className="text-lg">
        Prières <span className="font-sans text-sm text-muted">{logs?.length ?? 0} / 5</span>
      </h2>
      {PRAYER_KEYS.map((key) => {
        const current = logs?.find((l) => l.prayer === key)?.status
        return (
          <div key={key} role="group" aria-label={PRAYER_NAMES[key]} className="card p-3">
            <p className="mb-2 flex justify-between">
              <span className="font-medium">{PRAYER_NAMES[key]}</span>
              <span className="text-muted">{localTime(times[key])}</span>
            </p>
            <div className="grid grid-cols-4 gap-1.5">
              {STATUSES.map(([status, label, selected, detail]) => (
                <button
                  key={status}
                  type="button"
                  aria-pressed={current === status}
                  onClick={() => {
                    buzz()
                    // Un second appui sur le statut choisi le retire.
                    void setPrayer(date, key, current === status ? undefined : status).then((undo) => toast(`${PRAYER_NAMES[key]} mise à jour`, undo))
                  }}
                  className={`flex min-h-12 flex-col items-center justify-center rounded-lg text-xs font-medium transition active:scale-95 ${current === status ? selected : 'bg-surface2 text-muted'}`}
                >
                  {label}
                  {detail && <span className="text-[10px]">{detail}</span>}
                </button>
              ))}
            </div>
          </div>
        )
      })}
    </section>
  )
}

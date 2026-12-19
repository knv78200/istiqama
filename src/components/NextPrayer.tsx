import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerPrefs, type PrayerStatus } from '../db/schema.ts'
import { currentPrayer, nextPrayer, PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { clockText, nowSeconds, useClock } from '../lib/clock.ts'
import { localDate, localTime } from '../lib/date.ts'
import { hijriDate } from '../lib/hijri.ts'

const DOTS: Record<PrayerStatus, string> = { mosquee: 'bg-emerald', maison: 'bg-emerald/50', retard: 'bg-partielle', manquee: 'bg-ecart' }
const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`)

export function NextPrayer({ prefs, hijriOffset }: { prefs: PrayerPrefs; hijriOffset?: number }) {
  const now = new Date(useClock(nowSeconds) * 1000)
  const { key, at } = nextPrayer(now, prefs)
  const times = prayerTimes(now, prefs)
  const current = currentPrayer(now, prefs)
  const today = localDate(now)
  const logs = useLiveQuery(() => db.prayerLogs.where('date').equals(today).toArray(), [today])
  const pending = useLiveQuery(
    async () => (current ? !(await db.prayerLogs.where({ date: current.date, prayer: current.key }).first()) : false),
    [current?.date, current?.key],
  )
  const left = Math.ceil((at.getTime() - now.getTime()) / 1000)

  return (
    <section aria-label="Prochaine prière" className="rounded-3xl border border-line bg-linear-to-br from-emerald/30 via-surface2 to-surface1 p-4 shadow-lg shadow-black/30">
      <p className="text-sm text-muted first-letter:uppercase">
        {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {hijriDate(now, hijriOffset)}
      </p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p>
          <span className="block font-serif text-3xl">{PRAYER_NAMES[key]}</span>
          <span className="text-sm text-muted">
            à {localTime(at)} · {prefs.place}
          </span>
        </p>
        <p role="timer" className={`text-4xl font-semibold ${left < 15 * 60 ? 'text-gold' : ''}`}>
          {clockText(left)}
        </p>
      </div>
      {current && pending && (
        <button
          type="button"
          onClick={() => document.getElementById(`priere-${current.key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
          className="mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-gold bg-gold/10 px-3 text-sm text-gold"
        >
          {PRAYER_NAMES[current.key]} en cours · encore {duration(Math.max(1, Math.ceil((current.end.getTime() - now.getTime()) / 60000)))} · Valider
        </button>
      )}
      <ul className="mt-3 grid grid-cols-5 border-t border-line pt-2 text-center text-xs">
        {PRAYER_KEYS.map((k) => {
          const status = logs?.find((l) => l.prayer === k)?.status
          return (
            <li key={k} aria-current={k === key ? 'true' : undefined} className={k === key ? 'text-gold' : 'text-muted'}>
              {PRAYER_NAMES[k]}
              <span className="block text-sm font-semibold">{localTime(times[k])}</span>
              <span className={`mx-auto mt-1 block size-1.5 rounded-full ${status ? DOTS[status] : ''}`}>{status && <span className="sr-only">{status}</span>}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

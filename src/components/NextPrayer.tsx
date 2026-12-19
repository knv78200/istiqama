import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerPrefs, type PrayerStatus } from '../db/schema.ts'
import { currentPrayer, iqamaTimes, MOSQUE, nextPrayer, PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { nowSeconds, useClock } from '../lib/clock.ts'
import { localDate, localTime } from '../lib/date.ts'
import { hijriDate } from '../lib/hijri.ts'

const DOTS: Record<PrayerStatus, string> = { mosquee: 'bg-gold1', maison: 'bg-white/70', retard: 'bg-partielle', manquee: 'bg-ecart' }
const duration = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`)
const until = (from: Date, to: Date) => duration(Math.max(1, Math.ceil((to.getTime() - from.getTime()) / 60000)))

export function NextPrayer({ prefs, hijriOffset, targets }: { prefs: PrayerPrefs; hijriOffset?: number; targets: string[] }) {
  const now = new Date(useClock(nowSeconds) * 1000)
  const next = nextPrayer(now, prefs)
  const today = localDate(now)
  const times = prayerTimes(now, prefs)
  const current = currentPrayer(now, prefs)
  const logs = useLiveQuery(() => db.prayerLogs.where('date').equals(today).toArray(), [today])
  const pending = useLiveQuery(
    async () => (current ? !(await db.prayerLogs.where({ date: current.date, prayer: current.key }).first()) : false),
    [current?.date, current?.key],
  )
  // Entre l'adhan et l'iqama, la prière à montrer est encore celle en cours.
  const waiting = current && iqamaTimes(new Date(`${current.date}T12:00`), prefs)?.[current.key]
  const shown = current && waiting && waiting > now ? { key: current.key, at: times[current.key] } : next
  const iqama = iqamaTimes(shown.at, prefs)?.[shown.key]
  const friday = prefs.method === 'mosquee' && now.getDay() === 5
  const name = (k: (typeof PRAYER_KEYS)[number], jumua = friday) => (k === 'dhuhr' && jumua ? 'Jumua' : PRAYER_NAMES[k])

  return (
    <section aria-label="Prochaine prière" className="hero">
      <p className="text-xs font-semibold tracking-wider uppercase opacity-75">Prochaine prière{localDate(shown.at) !== today ? ' · demain' : ''}</p>
      <p className="mt-1 text-4xl font-extrabold tracking-tight">{name(shown.key, prefs.method === 'mosquee' && shown.at.getDay() === 5)}</p>
      <p role="timer" className="text-lg font-semibold text-gold1">
        {shown.at > now ? `dans ${until(now, shown.at)}` : `adhan passé · iqama dans ${until(now, iqama!)}`}
      </p>
      <p className="text-sm opacity-85">
        Adhan {localTime(shown.at)}
        {iqama && ` · iqama ${localTime(iqama)}`}
        {targets.includes(shown.key) && ' · objectif mosquée'}
      </p>
      {current && pending && (
        <button
          type="button"
          onClick={() => document.getElementById(`priere-${current.key}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })}
          className="relative z-10 mt-3 flex min-h-11 w-full items-center justify-center rounded-full border border-gold1 bg-white/10 px-3 text-sm font-semibold text-gold1"
        >
          {name(current.key)} en cours · encore {until(now, current.end)} · Valider
        </button>
      )}
      <ul className="relative z-10 mt-3 grid grid-cols-5 border-t border-white/15 pt-2 text-center text-xs">
        {PRAYER_KEYS.map((k) => {
          const status = logs?.find((l) => l.prayer === k)?.status
          return (
            <li key={k} aria-current={k === shown.key ? 'true' : undefined} className={k === shown.key ? 'text-gold1' : 'opacity-70'}>
              {name(k)}
              <span className="block text-[15px] font-bold">{localTime(times[k])}</span>
              <span className={`mx-auto mt-1 block size-1.5 rounded-full ${status ? DOTS[status] : ''}`}>{status && <span className="sr-only">{status}</span>}</span>
            </li>
          )
        })}
      </ul>
      <p className="mt-2 text-center text-xs opacity-60">
        {prefs.method === 'mosquee' ? MOSQUE : prefs.place} · {hijriDate(now, hijriOffset)}
      </p>
    </section>
  )
}

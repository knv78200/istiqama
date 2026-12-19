import { nextPrayer, PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { PRAYER_KEYS, type PrayerPrefs } from '../db/schema.ts'
import { clockText, nowSeconds, useClock } from '../lib/clock.ts'
import { localTime } from '../lib/date.ts'

export function NextPrayer({ prefs }: { prefs: PrayerPrefs }) {
  const now = new Date(useClock(nowSeconds) * 1000)
  const { key, at } = nextPrayer(now, prefs)
  const times = prayerTimes(now, prefs)
  const left = Math.ceil((at.getTime() - now.getTime()) / 1000)
  return (
    <section aria-label="Prochaine prière" className="rounded-3xl border border-line bg-linear-to-br from-emerald/30 via-surface2 to-surface1 p-5 shadow-lg shadow-black/30">
      <p className="text-sm text-muted first-letter:uppercase">
        {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {prefs.place}
      </p>
      <p className="mt-3 font-serif text-4xl">{PRAYER_NAMES[key]}</p>
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-muted">à {localTime(at)}</span>
        <span role="timer" className={`text-4xl font-semibold ${left < 15 * 60 ? 'text-gold' : ''}`}>
          {clockText(left)}
        </span>
      </p>
      <ul className="mt-4 grid grid-cols-5 border-t border-line pt-3 text-center text-xs">
        {PRAYER_KEYS.map((k) => (
          <li key={k} aria-current={k === key ? 'true' : undefined} className={k === key ? 'text-gold' : 'text-muted'}>
            {PRAYER_NAMES[k]}
            <span className="block text-sm font-semibold">{localTime(times[k])}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

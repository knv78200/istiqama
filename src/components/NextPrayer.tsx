import { nextPrayer, PRAYER_NAMES } from '../engine/prayers.ts'
import type { PrayerPrefs } from '../db/schema.ts'
import { clockText, nowSeconds, useClock } from '../lib/clock.ts'
import { localTime } from '../lib/date.ts'

export function NextPrayer({ prefs }: { prefs: PrayerPrefs }) {
  const now = new Date(useClock(nowSeconds) * 1000)
  const { key, at } = nextPrayer(now, prefs)
  const left = Math.ceil((at.getTime() - now.getTime()) / 1000)
  return (
    <section aria-label="Prochaine prière" className="card">
      <p className="text-sm text-muted first-letter:uppercase">
        {now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · {prefs.place}
      </p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <p className="font-serif text-2xl">
          {PRAYER_NAMES[key]} <span className="font-sans text-base text-muted">{localTime(at)}</span>
        </p>
        <p role="timer" className={`text-3xl font-semibold ${left < 15 * 60 ? 'text-gold' : ''}`}>
          {clockText(left)}
        </p>
      </div>
    </section>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { Landmark } from 'lucide-react'
import { useState } from 'react'
import { setPrayer, setQada } from '../db/actions.ts'
import { db } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerKey, type PrayerPrefs, type PrayerStatus } from '../db/schema.ts'
import { currentPrayer, nextPrayer, PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { XP } from '../engine/progression.ts'
import { nowSeconds, useClock } from '../lib/clock.ts'
import { localDate, localTime, shiftDate } from '../lib/date.ts'
import { buzz } from '../lib/haptics.ts'
import { toast } from '../lib/toast.ts'

const STATUSES: [PrayerStatus, string, string, string][] = [
  ['mosquee', 'Mosquée', 'bg-reussie text-bg', 'À la mosquée'],
  ['maison', 'Maison', 'bg-reussie text-bg', 'Maison, à l’heure'],
  ['retard', 'Retard', 'bg-partielle text-bg', 'En retard'],
  ['manquee', 'Manquée', 'bg-ecart text-white', 'Manquée'],
]

export function Prayers({ date, prefs }: { date: string; prefs: PrayerPrefs }) {
  const logs = useLiveQuery(() => db.prayerLogs.where('date').equals(date).toArray(), [date])
  const now = new Date(useClock(nowSeconds) * 1000)
  const times = prayerTimes(new Date(`${date}T12:00`), prefs)
  const today = date === localDate(now)
  const current = currentPrayer(now, prefs)
  const next = nextPrayer(now, prefs)

  return (
    <section aria-labelledby="titre-prieres" className="flex flex-col gap-1.5">
      <h2 id="titre-prieres" className="text-lg">
        Prières <span className="font-sans text-sm text-muted">{logs?.length ?? 0} / 5</span>
      </h2>
      {PRAYER_KEYS.map((key) => {
        const log = logs?.find((l) => l.prayer === key)
        const active = current?.date === date && current.key === key
        const soon = today && next.key === key && next.at.getTime() - now.getTime() <= 20 * 60000
        const future = today && times[key] > now
        const missed = today && !log && !active && times[key] <= now
        return (
          <div
            key={key}
            id={`priere-${key}`}
            role="group"
            aria-label={PRAYER_NAMES[key]}
            className={`rounded-2xl border bg-surface1 px-2 pt-1 pb-2 ${active ? 'border-gold shadow-md shadow-gold/10' : 'border-line'} ${future && !soon ? 'opacity-60' : ''}`}
          >
            <p className="flex items-baseline justify-between px-1 pb-1 text-sm">
              <span className="font-medium">{PRAYER_NAMES[key]}</span>
              <span className={missed ? 'text-partielle' : 'text-muted'}>
                {missed && 'à renseigner · '}
                {localTime(times[key])}
              </span>
            </p>
            <div className="grid grid-cols-[1.3fr_1fr_1fr_1fr] gap-1">
              {STATUSES.map(([status, label, selected, full]) => {
                const pressed = log?.status === status
                const mosque = status === 'mosquee'
                return (
                  <button
                    key={status}
                    type="button"
                    title={full}
                    aria-label={full}
                    aria-pressed={pressed}
                    onClick={() => {
                      buzz()
                      // Un second appui sur le statut choisi le retire.
                      void setPrayer(date, key, pressed ? undefined : status).then((undo) => toast(`${PRAYER_NAMES[key]} mise à jour`, undo))
                    }}
                    className={`relative flex h-11 items-center justify-center gap-0.5 rounded-lg text-xs font-medium whitespace-nowrap transition active:scale-95 ${pressed ? selected : mosque ? 'bg-emerald/15 text-ink' : 'bg-surface2 text-muted'}`}
                  >
                    {mosque && <Landmark aria-hidden="true" className="size-3 shrink-0" />}
                    {label}
                    {mosque && !pressed && <sup aria-hidden="true" className="absolute top-0.5 right-0.5 text-[8px] leading-none text-emerald">+{XP.prayer.mosquee - XP.prayer.maison}</sup>}
                  </button>
                )
              })}
            </div>
            {log?.status === 'manquee' && (
              <button type="button" aria-pressed={!!log.qada} onClick={() => void setQada(date, key, !log.qada)} className={`mt-1 min-h-11 w-full text-sm underline ${log.qada ? 'text-emerald' : 'text-muted'}`}>
                {log.qada ? '✓ Rattrapée (Qada)' : 'Rattrapée (Qada)'}
              </button>
            )}
            {today && !log && (soon || active) && <MosqueSteps date={date} prayer={key} />}
          </div>
        )
      })}
    </section>
  )
}

const STEPS = ['Ablutions', 'Chaussures', 'Parti']

function MosqueSteps({ date, prayer }: { date: string; prayer: PrayerKey }) {
  const storageKey = `mosquee-${date}-${prayer}`
  const [step, setStep] = useState(() => Number(sessionStorage.getItem(storageKey) ?? 0))
  const elapsed = (new Date(`${date}T12:00`).getDay() + 6) % 7
  const monday = shiftDate(date, -elapsed)
  const week = useLiveQuery(() => db.prayerLogs.where('date').between(monday, date, true, true).filter((p) => p.status === 'mosquee').count(), [monday, date])

  return (
    <details className="mt-1">
      <summary className="min-h-11 content-center px-1 text-sm text-emerald">Mosquée à 1 minute</summary>
      <div className="grid grid-cols-3 gap-1">
        {STEPS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={step > i}
            onClick={() => {
              const value = step > i ? i : i + 1
              sessionStorage.setItem(storageKey, String(value))
              setStep(value)
              buzz()
            }}
            className={`h-11 rounded-lg text-xs ${step > i ? 'bg-emerald text-bg' : 'bg-surface2 text-muted'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="mt-1 px-1 text-xs text-muted">
        Mosquée cette semaine : {week ?? 0} / {(elapsed + 1) * 5}
      </p>
    </details>
  )
}

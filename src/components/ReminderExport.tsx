import { Summary } from './Summary.tsx'
import { CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { saveSettings } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerKey, type Settings } from '../db/schema.ts'
import { DEFAULT_PREFS, PRAYER_NAMES } from '../engine/prayers.ts'
import { localDate } from '../lib/date.ts'
import { download } from '../lib/download.ts'
import { bedtime } from '../lib/daily.ts'
import { buildIcs, DEFAULT_REMINDERS, EXTRA_NAMES, type Extras } from '../lib/ics.ts'

export function ReminderExport({ settings }: { settings: Settings }) {
  const reminders = settings.reminders ?? DEFAULT_REMINDERS
  const [message, setMessage] = useState('')
  const set = (key: PrayerKey, lead: number | undefined) => saveSettings({ reminders: { ...reminders, [key]: lead } })

  function generate(days: number) {
    download(`rappels-${localDate()}.ics`, buildIcs(settings.prayer ?? DEFAULT_PREFS, reminders, days, new Date(), extras), 'text/calendar')
    setMessage('Fichier créé : ouvrez-le avec votre agenda.')
  }
  const kinds = settings.extraReminders ?? (Object.keys(EXTRA_NAMES) as Extras['kinds'])
  const extras: Extras = { kinds, riskTime: settings.riskTime, bedAt: (date) => bedtime(settings.planStart ?? date, date, settings.bedtime, settings.bedtimeGoal) }
  const none = !kinds.length && PRAYER_KEYS.every((k) => reminders[k] === undefined)

  return (
    <details className="card">
      <Summary title="Rappels (.ics)" badge={PRAYER_KEYS.filter((k) => reminders[k] !== undefined).map((k) => PRAYER_NAMES[k]).join(', ') || 'aucun'} />
      <div className="mt-3 flex flex-col gap-3">
        {(Object.keys(EXTRA_NAMES) as Extras['kinds']).map((kind) => (
          <label key={kind} className="flex min-h-11 items-center gap-3">
            <input type="checkbox" checked={kinds.includes(kind)} onChange={(e) => void saveSettings({ extraReminders: e.target.checked ? [...kinds, kind] : kinds.filter((k) => k !== kind) })} className="size-6 accent-emerald" />
            {EXTRA_NAMES[kind]}
          </label>
        ))}
        {PRAYER_KEYS.map((key) => (
          <label key={key} className="flex min-h-11 items-center justify-between gap-3">
            {PRAYER_NAMES[key]}
            <select
              value={reminders[key] ?? ''}
              onChange={(e) => set(key, e.target.value === '' ? undefined : Number(e.target.value))}
              className="min-h-11 w-40 rounded-xl border border-line bg-surface2 px-3"
            >
              <option value="">Aucun rappel</option>
              {[0, 5, 10, 15, 20, 30, 45].map((m) => (
                <option key={m} value={m}>
                  {m ? `${m} min avant` : 'À l’heure'}
                </option>
              ))}
            </select>
          </label>
        ))}
        {[7, 30].map((days) => (
          <button key={days} type="button" disabled={none} onClick={() => generate(days)} className="btn disabled:opacity-40">
            <CalendarPlus aria-hidden="true" className="size-4" /> Générer {days} jours
          </button>
        ))}
        <p className="text-xs text-muted">Les horaires sont figés dans le fichier : régénérez-le après un changement de lieu ou de méthode.</p>
        <p role="status" className="text-sm">
          {message}
        </p>
      </div>
    </details>
  )
}

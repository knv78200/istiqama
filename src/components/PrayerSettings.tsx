import { Summary } from './Summary.tsx'
import { useState, type FormEvent } from 'react'
import { saveSettings } from '../db/db.ts'
import { PRAYER_KEYS, type PrayerPrefs } from '../db/schema.ts'
import { DEFAULT_PREFS, METHOD_NAMES, MOSQUE, PRAYER_NAMES, prayerTimes } from '../engine/prayers.ts'
import { localTime } from '../lib/date.ts'

const field = 'min-h-11 w-full rounded-xl border border-line bg-surface2 px-3'
const toNumber = (v: FormDataEntryValue | null) => {
  const s = String(v).trim().replace(',', '.')
  return s ? Number(s) : NaN
}

export function PrayerSettings({ prefs = DEFAULT_PREFS }: { prefs?: PrayerPrefs }) {
  const [message, setMessage] = useState('')
  const times = prayerTimes(new Date(), prefs)
  const save = (patch: Partial<PrayerPrefs>) => saveSettings({ prayer: { ...prefs, ...patch } })

  async function onPlace(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const latitude = toNumber(form.get('latitude'))
    const longitude = toNumber(form.get('longitude'))
    if (!(Math.abs(latitude) <= 65 && Math.abs(longitude) <= 180))
      return setMessage('Latitude entre -65 et 65, longitude entre -180 et 180.')
    await save({ latitude, longitude, place: String(form.get('place')).trim() || 'Mon lieu' })
    setMessage('Lieu enregistré.')
  }

  return (
    <details className="card">
      <Summary title="Horaires de prière" badge={`${prefs.method === 'mosquee' ? MOSQUE : `${prefs.place} · ${prefs.method.toUpperCase()}`}`} />
      <div className="mt-3 flex flex-col gap-4">
        <label className="flex flex-col gap-1 text-sm">
          Méthode
          <select value={prefs.method} onChange={(e) => save({ method: e.target.value as PrayerPrefs['method'] })} className={field}>
            {Object.entries(METHOD_NAMES).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {prefs.method !== 'mosquee' && (
        <form key={`${prefs.latitude},${prefs.longitude},${prefs.place}`} onSubmit={onPlace} className="flex flex-col gap-2 text-sm">
          <label>
            Nom du lieu
            <input name="place" defaultValue={prefs.place} className={field} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            {/* Clavier complet : les pavés décimaux de téléphone n'ont pas toujours le signe moins. */}
            <label>
              Latitude
              <input name="latitude" defaultValue={prefs.latitude} className={field} />
            </label>
            <label>
              Longitude
              <input name="longitude" defaultValue={prefs.longitude} className={field} />
            </label>
          </div>
          <p className="text-muted">Sans réseau, le nom ne sert qu’à l’affichage : ce sont les coordonnées qui comptent.</p>
          <button type="submit" className="btn">
            Enregistrer le lieu
          </button>
          <p role="status">{message}</p>
        </form>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted">Ajustement en minutes</p>
          {PRAYER_KEYS.map((key) => {
            const value = prefs.adjustments[key]
            const step = (delta: number) => save({ adjustments: { ...prefs.adjustments, [key]: value + delta } })
            return (
              <div key={key} className="flex items-center gap-2">
                <span className="flex-1">
                  {PRAYER_NAMES[key]} <span className="text-muted">{localTime(times[key])}</span>
                </span>
                <button type="button" aria-label={`${PRAYER_NAMES[key]} : une minute plus tôt`} disabled={value <= -60} onClick={() => step(-1)} className="btn size-11 px-0">
                  −
                </button>
                <span className="w-10 text-center">{value > 0 ? `+${value}` : value}</span>
                <button type="button" aria-label={`${PRAYER_NAMES[key]} : une minute plus tard`} disabled={value >= 60} onClick={() => step(1)} className="btn size-11 px-0">
                  +
                </button>
              </div>
            )
          })}
        </div>
      </div>
    </details>
  )
}

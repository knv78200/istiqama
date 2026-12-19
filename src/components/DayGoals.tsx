import { Check, Minus } from 'lucide-react'
import { addDayValue, setDayFlag } from '../db/actions.ts'
import { saveSettings, useSettings } from '../db/db.ts'
import { usePlan } from '../db/usePlan.ts'
import { CONTENT } from '../data/content.ts'
import { IMPOSED, IMPOSED_KEYS, MINIMUM_PAGES } from '../engine/plan.ts'
import { buzz } from '../lib/haptics.ts'
import { toast } from '../lib/toast.ts'
import { number } from '../utils/formatFr.ts'
import { DhikrList } from './DhikrList.tsx'
import { Help } from './Help.tsx'

const small = 'btn min-w-11 px-3'

/** Objectifs imposés (paliers) et dhikr d'un jour : accueil et fiche d'un jour passé. */
export function DayGoals({ date }: { date: string }) {
  const data = usePlan(date)
  const settings = useSettings()
  if (!data || !settings) return null
  const log = data.day.dayLogs[0]
  const { levels } = data.plan.at(date)

  return (
    <>
      <section aria-label="Objectifs du jour">
        <h2 className="section-title">
          Objectifs du jour
          <Help topic="objectifs" />
        </h2>
        <div className="card flex flex-col divide-y divide-line py-1">
          {IMPOSED_KEYS.filter((key) => !log?.light || key === 'coran').map((key) => {
            const { label, unit, max, adds } = IMPOSED[key]
            const value = log?.[key] ?? 0
            const level = log?.light ? MINIMUM_PAGES : levels[key]
            const done = value >= level
            const add = (step: number) => {
              buzz()
              void addDayValue(date, key, step).then(({ before, value: after, undo }) => {
                if (before < level && after >= level) toast(`${label} : palier atteint`, undo)
              })
            }
            return (
              <div key={key} role="group" aria-label={label} className="flex flex-col gap-2 py-3">
                <p className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{label}</span>
                  <span className={done ? 'font-bold text-gold' : 'text-muted'}>
                    {done && <Check aria-label="atteint" className="mr-1 inline size-4" />}
                    {number(value)} / {number(level)} {unit}
                  </span>
                </p>
                <span role="progressbar" aria-label={`${label} : progression`} aria-valuemin={0} aria-valuemax={level} aria-valuenow={Math.min(value, level)} className="relative block h-2.5 overflow-hidden rounded-full bg-vide">
                  <span className="block h-full rounded-full bg-linear-to-r from-reussie to-gold2 transition-[width]" style={{ width: `${Math.min(100, (value / level) * 100)}%` }} />
                </span>
                <div className="flex justify-end gap-2">
                  <button type="button" aria-label={`${label} : retirer ${adds[0]}`} disabled={!value} className={`${small} mr-auto disabled:opacity-40`} onClick={() => add(-adds[0])}>
                    <Minus aria-hidden="true" className="size-4" />
                  </button>
                  {adds.map((step) => (
                    <button key={step} type="button" disabled={key === 'rawatib' && value >= max} className={`${small} btn-gold disabled:opacity-40`} onClick={() => add(step)}>
                      +{step}
                    </button>
                  ))}
                </div>
                {key === 'coran' && (
                  <label className="flex items-center gap-2 text-sm text-muted">
                    Marque-page
                    <input defaultValue={settings.coranBookmark} onChange={(e) => void saveSettings({ coranBookmark: e.target.value })} placeholder="sourate, page…" className="min-h-11 min-w-0 flex-1 rounded-xl border border-line bg-surface2 px-3 text-ink" />
                  </label>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section aria-label="Dhikr">
        <h2 className="section-title">Dhikr</h2>
        <div className="card flex flex-col divide-y divide-line py-1">
          {(['am', 'pm'] as const).map((key) => (
            <label key={key} className="flex min-h-12 items-center gap-3">
              <input type="checkbox" checked={!!log?.[key]} onChange={(e) => (buzz(), void setDayFlag(date, key, e.target.checked))} className="size-6 accent-emerald" />
              Adhkar du {key === 'am' ? 'matin' : 'soir'}
            </label>
          ))}
          <details>
            <summary className="min-h-11 content-center text-sm text-muted">Voir les adhkar à réciter</summary>
            <DhikrList items={CONTENT.adhkar} />
          </details>
          <div role="group" aria-label="Tasbih après la prière" className="flex items-center justify-between gap-2 py-2">
            <p>
              <span className="font-semibold">Tasbih après la prière</span>
              <span className="block text-sm text-muted">facultatif · 33 / 33 / 34</span>
            </p>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Retirer un tasbih" className={small} onClick={() => void addDayValue(date, 'tasbih', -1, 5)}>
                −
              </button>
              <span className="min-w-10 text-center text-xl font-bold">{log?.tasbih ?? 0}/5</span>
              <button type="button" aria-label="Ajouter un tasbih" className={small} onClick={() => (buzz(), void addDayValue(date, 'tasbih', 1, 5))}>
                +
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  )
}

import { useLiveQuery } from 'dexie-react-hooks'
import { saveObjective } from '../db/actions.ts'
import { db, saveSettings } from '../db/db.ts'
import type { Objective, Settings } from '../db/schema.ts'
import { Summary } from './Summary.tsx'
import { Switch } from './Switch.tsx'

const field = 'min-h-11 w-44 rounded-xl border border-line bg-surface2 px-3'
const SIZES = ['Normal', 'Grand', 'Très grand']
const EXTRA = ['Rawatib', 'Duha', 'Witr']

export function Preferences({ settings }: { settings: Settings }) {
  const objectives = useLiveQuery(() => db.objectives.toArray())
  const extra = (title: string) => objectives?.find((o) => o.title === title)
  // Désactiver masque l'objectif sans effacer son historique.
  const toggle = (title: string, active: boolean) => {
    const o: Objective | undefined = extra(title)
    return saveObjective(o ? { ...o, active } : { title, group: 'progressif', active })
  }
  return (
    <details className="card">
      <Summary title="Préférences" badge={`Texte ${SIZES[settings.hadithSize ?? 1].toLowerCase()}`} />
      <div className="mt-3 flex flex-col gap-2 text-sm">
        <label className="flex items-center justify-between gap-3">
          Texte des hadiths
          <select value={settings.hadithSize ?? 1} onChange={(e) => void saveSettings({ hadithSize: Number(e.target.value) })} className={field}>
            {SIZES.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center justify-between gap-3">
          Date hégirienne
          <select value={settings.hijriOffset ?? 0} onChange={(e) => void saveSettings({ hijriOffset: Number(e.target.value) })} className={field}>
            {[-2, -1, 0, 1, 2].map((n) => (
              <option key={n} value={n}>
                {n ? `${n > 0 ? '+' : ''}${n} jour${Math.abs(n) > 1 ? 's' : ''}` : 'Sans décalage'}
              </option>
            ))}
          </select>
        </label>
        <Switch label="Vibrations" on={settings.vibrations !== false} onChange={(vibrations) => void saveSettings({ vibrations })} />
        <Switch label="Animations réduites" on={!!settings.reducedMotion} onChange={(reducedMotion) => void saveSettings({ reducedMotion })} />
        <p className="mt-2 text-muted">Objectifs surérogatoires</p>
        {EXTRA.map((title) => (
          <Switch key={title} label={title} on={!!extra(title)?.active} onChange={(on) => void toggle(title, on)} />
        ))}
        <p className="text-muted">Pour caler les horaires sur votre mosquée, minute par minute : « Horaires de prière ».</p>
      </div>
    </details>
  )
}

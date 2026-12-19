import { DhikrList } from '../components/DhikrList.tsx'
import { Help } from '../components/Help.tsx'
import { Protection } from '../components/Protection.tsx'
import { saveSettings } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { usePlan } from '../db/usePlan.ts'
import { CONTENT } from '../data/content.ts'
import { IMPOSED, IMPOSED_KEYS, PHASE_DAYS, PHASES } from '../engine/plan.ts'
import { PRAYER_NAMES } from '../engine/prayers.ts'
import { useClock } from '../lib/clock.ts'
import { bedtime, byRef, listFr } from '../lib/daily.ts'
import { localDate } from '../lib/date.ts'
import { nextRamadan } from '../lib/hijri.ts'
import { number, pluralize } from '../utils/formatFr.ts'

export function Plan({ settings }: { settings: Settings }) {
  const date = useClock(localDate)
  const data = usePlan(date)
  if (!data) return null
  const { phase, phaseDays, levels } = data.plan
  const current = PHASES[phase - 1]
  const names = (i: number) => listFr(PHASES[i].mosque.map((k) => PRAYER_NAMES[k]))
  const ramadan = nextRamadan(new Date(`${date}T12:00`), settings.hijriOffset)
  const fasts = data.snapshot.dayLogs.filter((d) => d.fast && d.date.startsWith(date.slice(0, 7))).length
  const bed = bedtime(settings.planStart ?? date, date, settings.bedtime, settings.bedtimeGoal)
  const clock = (key: 'bedtime' | 'bedtimeGoal' | 'riskTime', name: string, fallback: string) => (
    <label className="flex items-center justify-between gap-3">
      {name}
      <input type="time" value={settings[key] ?? fallback} onChange={(e) => e.target.value && void saveSettings({ [key]: e.target.value })} className="min-h-11 rounded-xl border border-line bg-surface2 px-3" />
    </label>
  )

  return (
    <div className="flex flex-col gap-3">
      <section aria-label="Phase en cours" className="hero">
        <p className="text-xs font-semibold tracking-wider uppercase opacity-75">
          Phase {phase} sur {PHASES.length} · {current.name}
        </p>
        <p className="mt-1 text-2xl font-extrabold">{names(phase - 1)} à la mosquée</p>
        {phase < PHASES.length ? (
          <>
            <span role="progressbar" aria-label="Avancée vers la phase suivante" aria-valuemin={0} aria-valuemax={PHASE_DAYS} aria-valuenow={phaseDays} className="mt-3 block h-2.5 overflow-hidden rounded-full bg-white/15">
              <span className="block h-full rounded-full bg-linear-to-r from-reussie to-gold1" style={{ width: `${(phaseDays / PHASE_DAYS) * 100}%` }} />
            </span>
            <p className="mt-2 text-sm">
              <strong className="text-gold1">
                {phaseDays}/{PHASE_DAYS} jours
              </strong>{' '}
              réussis sur les 30 derniers. À {PHASE_DAYS}, vous passez à la phase {phase + 1}.
            </p>
          </>
        ) : (
          <p className="mt-2 font-semibold text-gold1">Dernière phase : tenez bon.</p>
        )}
      </section>

      <h2 className="section-title">
        Les 3 phases
        <Help topic="plan" />
      </h2>
      <ol className="card flex flex-col divide-y divide-line py-1">
        {PHASES.map((p, i) => (
          <li key={p.name} className={`flex items-start gap-3 py-3 ${i >= phase ? 'opacity-60' : ''}`}>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-extrabold ${i + 1 < phase ? 'bg-reussie text-bg' : i + 1 === phase ? 'btn-gold' : 'bg-surface2'}`}>{i + 1 < phase ? '✓' : i + 1}</span>
            <p>
              <strong>{p.name}</strong>
              <span className="block text-sm text-muted">Mosquée : {names(i)}</span>
            </p>
          </li>
        ))}
      </ol>

      <h2 className="section-title">
        Mes paliers
        <Help topic="objectifs" />
      </h2>
      <dl className="card grid grid-cols-2 gap-3">
        {IMPOSED_KEYS.map((k) => (
          <div key={k} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{IMPOSED[k].label}</dt>
            <dd className="text-2xl font-extrabold">
              {number(levels[k])} <span className="text-sm font-normal text-muted">/ {number(IMPOSED[k].max)} {IMPOSED[k].unit}</span>
            </dd>
          </div>
        ))}
      </dl>

      <h2 className="section-title">Mes heures</h2>
      <div className="card flex flex-col gap-3 text-sm">
        <p>
          Cette semaine, au lit à <strong className="block text-3xl">{bed}</strong>
          <span className="text-muted">15 minutes plus tôt chaque semaine, jusqu’à l’heure visée.</span>
        </p>
        {clock('bedtime', 'Coucher de départ', '23:30')}
        {clock('bedtimeGoal', 'Coucher visé', '22:30')}
        {clock('riskTime', 'Heure à risque', '16:45')}
        <p className="text-muted">Pour recevoir des rappels à ces heures : Profil, rubrique « Rappels ».</p>
      </div>

      <h2 className="section-title">Jeûne</h2>
      <div className="card flex flex-col gap-3">
        {ramadan && (
          <p>
            <strong>🌙 Ramadan</strong>
            <span className="block text-sm text-muted">
              {ramadan.days ? `Début attendu le ${ramadan.date.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}, dans ${pluralize(ramadan.days, 'jour', 'jours')}.` : 'Il commence aujourd’hui d’après le calendrier.'}
            </span>
          </p>
        )}
        <p>
          <strong>Lundi et jeudi</strong>
          <span className="block text-sm text-muted">{pluralize(fasts, 'jour jeûné', 'jours jeûnés')} ce mois-ci.</span>
        </p>
        <p className="text-sm text-muted">
          « {byRef('Bukhari 5066').t} » — {byRef('Bukhari 5066').r}
        </p>
      </div>

      <h2 className="section-title">Dhikr</h2>
      <details className="card">
        <summary className="min-h-11 content-center font-semibold">Les dhikr à répéter</summary>
        <DhikrList items={CONTENT.dhikr} />
      </details>

      <Protection settings={settings} />
    </div>
  )
}

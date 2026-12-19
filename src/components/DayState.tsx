import { setLightDay } from '../db/actions.ts'
import { usePlan } from '../db/usePlan.ts'
import { PRAYER_KEYS } from '../db/schema.ts'
import { IMPOSED, IMPOSED_KEYS, isGold, isHeld, LIGHT_DAYS_PER_MONTH, MINIMUM_PAGES, PHASES } from '../engine/plan.ts'
import { PRAYER_NAMES } from '../engine/prayers.ts'
import { listFr } from '../lib/daily.ts'
import { toast } from '../lib/toast.ts'
import { number, pluralize } from '../utils/formatFr.ts'
import { Help } from './Help.tsx'

/** Où en est la journée : ce qui manque pour la tenir, puis pour la réussir. */
export function DayState({ date }: { date: string }) {
  const data = usePlan(date)
  // Les jours d’avant le plan gardent l’ancienne règle : rien à réclamer.
  if (!data || date < (data.snapshot.planStart ?? '')) return null
  const { day, snapshot, plan } = data
  const log = day.dayLogs[0]
  const { levels, phase } = plan.at(date)
  const held = isHeld(date, day)
  const gold = isGold(date, day, levels, phase)

  const status = (k: string) => day.prayerLogs.find((p) => p.prayer === k)?.status
  const late = PRAYER_KEYS.filter((k) => status(k) !== 'mosquee' && status(k) !== 'maison')
  const pages = MINIMUM_PAGES - (log?.coran ?? 0)
  const socles = day.objectives.filter((o) => o.group === 'socle' && o.active && o.createdOn <= date && !day.objectiveLogs.some((l) => l.objectiveId === o.id && l.done))
  const minimum = [
    ...(late.length === 5 ? ['les 5 prières'] : late.map((k) => PRAYER_NAMES[k])),
    ...(pages > 0 ? [pluralize(pages, 'page de Coran', 'pages de Coran')] : []),
    ...(log?.am ? [] : ['les adhkar du matin']),
    ...(log?.pm ? [] : ['les adhkar du soir']),
    ...socles.map((o) => `« ${o.title} »`),
  ]
  const more = [
    ...PHASES[phase - 1].mosque.filter((k) => status(k) !== 'mosquee').map((k) => `${PRAYER_NAMES[k]} à la mosquée`),
    ...IMPOSED_KEYS.filter((k) => (log?.[k] ?? 0) < levels[k]).map((k) => `${IMPOSED[k].label} (${number(levels[k])})`),
  ]
  const month = date.slice(0, 7)
  const used = snapshot.dayLogs.filter((d) => d.light && d.date.startsWith(month)).length

  return (
    <section aria-label="État de la journée" className="flex flex-col gap-2">
      <div className={`flex items-start gap-2 rounded-[20px] p-4 ${gold ? 'btn-gold' : held ? 'bg-reussie text-bg' : 'border border-dashed border-line bg-card'}`}>
        <div role="status" className="flex-1">
          <p className="text-lg font-bold">{gold ? '★ Journée réussie' : held ? '✓ Journée tenue' : 'Il vous reste'}</p>
          <p className="text-sm">
            {gold ? 'Tous vos objectifs sont atteints. Qu’Allah accepte.' : held ? (log?.light ? 'Jour allégé : le minimum suffit.' : `Pour la réussir : ${listFr(more)}.`) : listFr(minimum)}
          </p>
        </div>
        <Help topic="tenue" />
      </div>
      <button
        type="button"
        aria-pressed={!!log?.light}
        className={`btn text-sm ${log?.light ? 'border-gold text-gold' : 'text-muted'}`}
        onClick={() => void setLightDay(date, !log?.light).then((ok) => !ok && toast(`Déjà ${LIGHT_DAYS_PER_MONTH} jours allégés ce mois-ci`))}
      >
        {log?.light ? '✓ Jour allégé' : 'Jour allégé (maladie, voyage)'} · {used}/{LIGHT_DAYS_PER_MONTH}
      </button>
    </section>
  )
}

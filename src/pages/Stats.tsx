import { useLiveQuery } from 'dexie-react-hooks'
import { ClipboardCopy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { TRIGGER_NAMES } from '../components/IncidentForm.tsx'
import { CATEGORIES, type Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { shiftDate } from '../lib/date.ts'
import { toast } from '../lib/toast.ts'
import { number, percent, pluralize } from '../utils/formatFr.ts'
import { analyze, MIN_SAMPLE, PERIODS, SLOTS, type Period } from '../engine/analytics.ts'
import { weeklyReport } from '../engine/weeklyReport.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'
import { label } from '../lib/labels.ts'

const axis = { stroke: 'var(--color-muted)', fontSize: 11, tickLine: false }
const tooltip = { contentStyle: { background: 'var(--color-surface2)', border: '1px solid rgba(201,168,76,0.18)', borderRadius: 12 }, cursor: { fill: 'var(--color-vide)' } }
// Légende en texte clair : les couleurs sombres restent sur les pastilles.
const legend = { wrapperStyle: { fontSize: 12 }, formatter: (name: string) => <span className="text-muted">{name}</span> }
const delta = (now?: number, before?: number) =>
  now === undefined || before === undefined ? undefined : `${now >= before ? '+' : '−'}${Math.abs(now - before)} pts vs période précédente`
const UNLOCKS = ['Évolution des journées sur 30 jours', 'Assiduité à la mosquée, prière par prière', 'Liens entre habitudes et journées sans écart', 'Vos déclencheurs les plus fréquents']

export default function Stats({ settings }: { settings: Settings }) {
  const today = useClock(localDate)
  const [period, setPeriod] = useState<Period>(30)
  const [cell, setCell] = useState<[number, number]>()
  const snapshot = useLiveQuery(() => loadSnapshot('0000-00-00', '9999-99-99'))
  if (!snapshot) return null
  const a = analyze(snapshot, today, period)
  const before = period === 'tout' ? undefined : analyze(snapshot, shiftDate(today, -period), period)
  const previous = before?.tracked ? before : undefined
  const total = CATEGORIES.reduce((n, c) => n + a.categories[c], 0)
  const heatMax = Math.max(1, ...a.heatmap.flat())

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label="Période" className="grid grid-cols-4 gap-2">
        {PERIODS.map((p) => (
          <button key={p} type="button" aria-pressed={period === p} onClick={() => setPeriod(p)} className={`btn px-0 text-sm ${period === p ? 'border-gold text-gold' : 'text-muted'}`}>
            {p === 'tout' ? 'Tout' : `${p} jours`}
          </button>
        ))}
      </div>

      <dl className="grid grid-cols-2 gap-2">
        <Tile name="Jours sans écart" value={percent(a.cleanRate)} note={delta(a.cleanRate, previous?.cleanRate) ?? pluralize(a.tracked, 'jour renseigné', 'jours renseignés')} />
        <Tile name="Série actuelle" value={`${a.streak} j`} note={`Meilleure : ${a.best} j`} />
        <Tile name="Envies surmontées" value={number(a.urgeWins)} note={previous ? `${number(previous.urgeWins)} la période d’avant` : 'sur la période'} />
        <Tile name="Prières à la mosquée" value={percent(a.mosqueRate)} note={`${a.mosque} sur ${pluralize(a.prayerCount, 'prière notée', 'prières notées')}`} />
      </dl>

      {!a.tracked ? (
        <section className="card flex flex-col gap-3">
          <h2 className="text-lg">Vos analyses arrivent</h2>
          <ul className="list-inside list-disc text-sm text-muted">
            {UNLOCKS.map((u) => (
              <li key={u}>{u}</li>
            ))}
          </ul>
          <a href="#aujourdhui" className="btn bg-emerald text-bg">
            Commencer aujourd’hui
          </a>
          <p className="text-xs text-muted">Pour voir un exemple, un jeu de démo se charge dans Profil, rubrique Avancé.</p>
        </section>
      ) : (
        <>
          <Panel title="Évolution des journées">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={a.series} margin={{ left: -28, right: 14 }}>
                <CartesianGrid stroke="var(--color-vide)" vertical={false} />
                <XAxis dataKey="label" {...axis} minTickGap={8} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} />
                <Legend {...legend} />
                <Bar isAnimationActive={false} stackId="j" dataKey="reussie" name="Réussies" fill="var(--color-emerald)" />
                <Bar isAnimationActive={false} stackId="j" dataKey="partielle" name="Partielles" fill="var(--color-partielle)" />
                <Bar isAnimationActive={false} stackId="j" dataKey="ecart" name="Écarts" fill="var(--color-ecart)" />
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Mosquée et maison">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={a.series} margin={{ left: -28, right: 14 }}>
                <CartesianGrid stroke="var(--color-vide)" vertical={false} />
                <XAxis dataKey="label" {...axis} minTickGap={8} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} />
                <Legend {...legend} />
                <Line isAnimationActive={false} dataKey="mosquee" name="Mosquée" stroke="var(--color-gold2)" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} dataKey="maison" name="Maison" stroke="var(--color-emerald)" strokeWidth={2} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Détail par prière">
            {a.weakest && (
              <p className="mb-2 text-sm text-partielle">
                La plus fragile : {a.weakest}
                {a.weakest === 'Fajr' || a.weakest === 'Icha' ? ' (la fatigue pèse souvent ici)' : ''}.
              </p>
            )}
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={a.byPrayer} layout="vertical" margin={{ left: -4, right: 8 }}>
                <XAxis type="number" allowDecimals={false} {...axis} />
                <YAxis type="category" dataKey="name" width={62} {...axis} />
                <Tooltip {...tooltip} />
                <Legend {...legend} />
                <Bar isAnimationActive={false} stackId="p" dataKey="mosquee" name="Mosquée" fill="var(--color-gold2)" />
                <Bar isAnimationActive={false} stackId="p" dataKey="maison" name="Maison" fill="var(--color-emerald)" />
                <Bar isAnimationActive={false} stackId="p" dataKey="retard" name="Retard" fill="var(--color-partielle)" />
                <Bar isAnimationActive={false} stackId="p" dataKey="manquee" name="Manquée" fill="var(--color-ecart)" />
                <Bar isAnimationActive={false} stackId="p" dataKey="qada" name="Qada" fill="#6B8E9E" />
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Habitudes et progression">
            <dl className="grid grid-cols-2 gap-2">
              <Tile name="Istighfar au total" value={number(a.habitTotals.istighfar)} note={`${number(a.habitTotals.istighfarPerDay)} par jour renseigné`} />
              <Tile name="Pages de Coran" value={number(a.habitTotals.pages)} />
              <Tile name="Boucliers tenus" value={percent(a.habitTotals.shieldRate)} />
            </dl>
          </Panel>

          <Panel title="Habitudes et journées sans écart">
            <ul className="flex flex-col gap-3 text-sm">
              {a.correlations.map((c) => (
                <li key={c.name}>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-muted">
                    Avec : {percent(c.with.rate)} ({c.with.n} j). Sans : {percent(c.without.rate)} ({c.without.n} j).
                  </p>
                  {c.small && <p className="text-xs text-partielle">Échantillon inférieur à {MIN_SAMPLE} jours : à ne pas interpréter.</p>}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted">Une association observée ne prouve pas une cause.</p>
          </Panel>
        </>
      )}

      <Panel title="Répartition des écarts">
        {total === 0 ? (
          <p className="text-sm text-muted">Aucun écart sur la période.</p>
        ) : (
          <>
            {CATEGORIES.map((c) => (
              <div key={c} className="mb-2 text-sm">
                <p className="flex justify-between">
                  <span>{label(c, settings.discreet)}</span>
                  <span>{a.categories[c]}</span>
                </p>
                <div className="h-2 rounded-full bg-vide">
                  <div className="h-full rounded-full bg-ecart" style={{ width: `${(a.categories[c] / total) * 100}%` }} />
                </div>
              </div>
            ))}
            <h3 className="mt-4 mb-2 font-serif">Top déclencheurs</h3>
            {!a.triggers.length && <p className="text-sm text-muted">Aucun déclencheur noté.</p>}
            {a.triggers.map((t) => (
              <div key={t.trigger} className="mb-1.5 grid grid-cols-[6.5rem_1fr_1.5rem] items-center gap-2 text-xs">
                <span>{TRIGGER_NAMES[t.trigger]}</span>
                <span className="h-1.5 rounded-full bg-vide">
                  <span className="block h-full rounded-full bg-gold" style={{ width: `${(t.n / a.triggers[0].n) * 100}%` }} />
                </span>
                <span className="text-right">{t.n}</span>
              </div>
            ))}
          </>
        )}
      </Panel>

      <Panel title="Fenêtres sensibles">
        <table className="w-full table-fixed border-separate border-spacing-1 text-center text-xs">
          <thead>
            <tr className="text-muted">
              <th className="w-9" />
              {SLOTS.map((s) => (
                <th key={s.name} scope="col" className="font-normal">
                  {s.name === 'Après-midi' ? 'A.-m.' : s.name}
                  <span className="block text-[9px] whitespace-nowrap">{s.range}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map((d, i) => (
              <tr key={d}>
                <th scope="row" className="text-left font-normal text-muted">
                  {d}
                </th>
                {a.heatmap[i].map((n, slot) => (
                  <td key={slot} className="h-11 p-0">
                    <button type="button" aria-label={`${d}, ${SLOTS[slot].range} : ${n}`} aria-pressed={cell?.[0] === i && cell[1] === slot} onClick={() => setCell([i, slot])} className="relative size-full overflow-hidden rounded bg-vide">
                      <span className="absolute inset-0 bg-ecart" style={{ opacity: n / heatMax }} />
                      <span className="relative">{n || ''}</span>
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-2 flex items-center justify-center gap-2 text-xs text-muted">
          0 <span aria-hidden="true" className="h-2 w-24 rounded-full bg-linear-to-r from-vide to-ecart" /> {heatMax}
        </div>
        <p role="status" className="mt-1 text-center text-sm">
          {cell && `${['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'][cell[0]]}, ${SLOTS[cell[1]].range} : ${pluralize(a.heatmap[cell[0]][cell[1]], 'écart', 'écarts')}`}
        </p>
      </Panel>

      <ReportButton build={() => weeklyReport(snapshot, today)} />
    </div>
  )
}

function Tile({ name, value, note }: { name: string; value: string; note?: string }) {
  return (
    <div className="card p-3">
      <dt className="text-xs text-muted">{name}</dt>
      <dd className="text-2xl font-semibold">{value}</dd>
      {note && <dd className="text-xs text-muted">{note}</dd>}
    </div>
  )
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card min-w-0">
      <h2 className="mb-3 text-lg">{title}</h2>
      {children}
    </section>
  )
}

function ReportButton({ build }: { build: () => string }) {
  const [state, setState] = useState<{ message: string; text?: string }>({ message: '' })
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        className="btn"
        onClick={async () => {
          const text = build()
          try {
            await navigator.clipboard.writeText(text)
            setState({ message: '' })
            toast('Bilan copié')
          } catch {
            setState({ message: 'Copie refusée : sélectionnez le texte ci-dessous.', text })
          }
        }}
      >
        <ClipboardCopy aria-hidden="true" className="size-4" /> Exporter mon bilan hebdo (Markdown)
      </button>
      <p className="text-xs text-muted">Sans nom, note ni lieu. Il mentionne vos prières et vos déclencheurs : à vous de choisir où le coller.</p>
      <p role="status" className="text-sm">
        {state.message}
      </p>
      {state.text && <textarea readOnly rows={8} value={state.text} className="rounded-xl border border-line bg-surface2 p-3 text-xs" />}
    </div>
  )
}

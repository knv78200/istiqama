import { useLiveQuery } from 'dexie-react-hooks'
import { ClipboardCopy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { TRIGGER_NAMES } from '../components/IncidentForm.tsx'
import { CATEGORIES, type Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { analyze, MIN_SAMPLE, PERIODS, SLOTS, type Period } from '../engine/analytics.ts'
import { weeklyReport } from '../engine/weeklyReport.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'
import { label } from '../lib/labels.ts'

const axis = { stroke: '#94A8A0', fontSize: 11, tickLine: false }
const tooltip = { contentStyle: { background: '#162924', border: '1px solid rgba(201,168,76,0.18)', borderRadius: 12 }, cursor: { fill: '#24342F' } }
// Légende en texte clair : les couleurs sombres restent sur les pastilles.
const legend = { wrapperStyle: { fontSize: 12 }, formatter: (name: string) => <span className="text-muted">{name}</span> }
const pct = (v: number | undefined) => (v === undefined ? '—' : `${v} %`)

export default function Stats({ settings }: { settings: Settings }) {
  const today = useClock(localDate)
  const [period, setPeriod] = useState<Period>(30)
  const snapshot = useLiveQuery(() => loadSnapshot('0000-00-00', '9999-99-99'))
  if (!snapshot) return null
  const a = analyze(snapshot, today, period)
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
        <Tile name="Jours sans écart" value={pct(a.cleanRate)} note={`${a.tracked} jour(s) renseigné(s)`} />
        <Tile name="Série actuelle" value={`${a.streak} j`} note={`Meilleure : ${a.best} j`} />
        <Tile name="Envies surmontées" value={String(a.urgeWins)} />
        <Tile name="Prières à la mosquée" value={pct(a.mosqueRate)} />
      </dl>

      {!a.tracked ? (
        <p className="card text-center text-muted">Les graphiques apparaîtront avec vos premières saisies.</p>
      ) : (
        <>
          <Panel title="Évolution des journées">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={a.series} margin={{ left: -28, right: 14 }}>
                <CartesianGrid stroke="#24342F" vertical={false} />
                <XAxis dataKey="label" {...axis} minTickGap={8} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} />
                <Legend {...legend} />
                <Bar isAnimationActive={false} stackId="j" dataKey="reussie" name="Réussies" fill="#28A679" />
                <Bar isAnimationActive={false} stackId="j" dataKey="partielle" name="Partielles" fill="#D4A13E" />
                <Bar isAnimationActive={false} stackId="j" dataKey="ecart" name="Écarts" fill="#9E4747" />
              </BarChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Mosquée et maison">
            <ResponsiveContainer width="100%" height={180}>
              <LineChart data={a.series} margin={{ left: -28, right: 14 }}>
                <CartesianGrid stroke="#24342F" vertical={false} />
                <XAxis dataKey="label" {...axis} minTickGap={8} />
                <YAxis allowDecimals={false} {...axis} />
                <Tooltip {...tooltip} />
                <Legend {...legend} />
                <Line isAnimationActive={false} dataKey="mosquee" name="Mosquée" stroke="#C9A84C" strokeWidth={2} dot={false} />
                <Line isAnimationActive={false} dataKey="maison" name="Maison" stroke="#28A679" strokeWidth={2} strokeDasharray="4 3" dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </Panel>

          <Panel title="Habitudes et journées sans écart">
            <ul className="flex flex-col gap-3 text-sm">
              {a.correlations.map((c) => (
                <li key={c.name}>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-muted">
                    Avec : {pct(c.with.rate)} ({c.with.n} j). Sans : {pct(c.without.rate)} ({c.without.n} j).
                  </p>
                  {c.small && <p className="text-xs text-partielle">Échantillon inférieur à {MIN_SAMPLE} jours : à ne pas interpréter.</p>}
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
            <p className="mt-3 text-sm text-muted">{a.triggers.map((t) => `${TRIGGER_NAMES[t.trigger]} (${t.n})`).join(' · ') || 'Aucun déclencheur noté.'}</p>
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
                  <td key={slot} className="relative h-8 overflow-hidden rounded bg-vide">
                    <span className="absolute inset-0 bg-ecart" style={{ opacity: n / heatMax }} />
                    <span className="relative">{n || ''}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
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
            setState({ message: 'Bilan copié.' })
          } catch {
            setState({ message: 'Copie refusée : sélectionnez le texte ci-dessous.', text })
          }
        }}
      >
        <ClipboardCopy aria-hidden="true" className="size-4" /> Exporter mon bilan hebdo (Markdown)
      </button>
      <p className="text-xs text-muted">Sans nom, note ni lieu. Il mentionne vos prières et vos déclencheurs : à vous de choisir où le coller.</p>
      <p role="status" className="text-sm">
        {state.message}
      </p>
      {state.text && <textarea readOnly rows={8} value={state.text} className="rounded-xl border border-line bg-surface2 p-3 text-xs" />}
    </div>
  )
}

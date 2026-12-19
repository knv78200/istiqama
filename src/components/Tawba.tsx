import { useLiveQuery } from 'dexie-react-hooks'
import { db, useSettings } from '../db/db.ts'
import { CONTENT } from '../data/content.ts'
import { byRef } from '../lib/daily.ts'
import { localDate } from '../lib/date.ts'
import { pluralize } from '../utils/formatFr.ts'
import { Quote } from './Quote.tsx'

const gap = (a: string, b: string) => Math.round((new Date(`${b}T12:00`).getTime() - new Date(`${a}T12:00`).getTime()) / 864e5)

/** Après un écart : repartir tout de suite, sans honte. */
export function Tawba({ onClose }: { onClose: () => void }) {
  const settings = useSettings()
  const best = useLiveQuery(async () => {
    const start = (await db.settings.get('app'))?.planStart
    const dates = (await db.incidents.orderBy('date').toArray()).map((i) => i.date)
    const points = [...(start ? [start] : []), ...dates].sort()
    return Math.max(0, ...points.slice(1).map((d, i) => gap(points[i], d)), points.length ? gap(points.at(-1)!, localDate()) : 0)
  })
  const istighfar = CONTENT.dhikr.find((d) => d.r.startsWith('Muslim 2702'))!

  return (
    <div className="flex flex-col gap-3">
      <p aria-hidden="true" className="text-center text-6xl">
        🤍
      </p>
      <p className="text-center text-2xl font-extrabold">On repart. Maintenant.</p>
      <Quote q={byRef('Coran 39:53')} />
      <Quote q={byRef('Tirmidhi 2499')} />
      <h3 className="section-title">Ce que vous faites maintenant</h3>
      <ol className="card flex list-inside list-decimal flex-col divide-y divide-line py-1 [&_li]:py-3">
        <li>
          <strong>Ghusl</strong>, puis <strong>deux rakaat</strong> de repentir.
          <span className="mt-1 block text-sm text-muted">
            « {byRef('Abu Dawud 1521').t} » — {byRef('Abu Dawud 1521').r}
          </span>
        </li>
        <li>
          <strong>{istighfar.fr}</strong>, autant que vous pouvez.
          <span lang="ar" className="arabic block">
            {istighfar.ar}
          </span>
        </li>
        <li>
          <strong>Une bonne action</strong> aujourd’hui : une sadaqa, même 1 €, ou un appel à vos parents.
        </li>
        <li>
          Regardez <strong>ce qui vous a fait tomber</strong> (heure, application, état) et fermez cette porte.
        </li>
      </ol>
      {!!best && settings && <p className="card text-center">Votre meilleure série reste de {pluralize(best, 'jour', 'jours')}. Vous l’avez fait une fois, vous le referez.</p>}
      <button type="button" className="btn btn-gold min-h-14" onClick={onClose}>
        Je repars
      </button>
    </div>
  )
}

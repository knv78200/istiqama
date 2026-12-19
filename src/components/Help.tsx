import { useState, type ReactNode } from 'react'
import { byRef } from '../lib/daily.ts'
import { Sheet } from './Sheet.tsx'

const HELP: Record<'prieres' | 'objectifs' | 'tenue' | 'plan', [title: string, body: ReactNode]> = {
  prieres: [
    'Mes prières',
    <>
      <p>Après chaque prière, touchez : Mosquée, Maison (à l’heure), Retard ou Manquée. Touchez de nouveau pour annuler.</p>
      <p>Les prières marquées « objectif » sont celles que votre phase demande à la mosquée.</p>
    </>,
  ],
  objectifs: [
    'Objectifs du jour',
    <>
      <p>Chaque objectif a un palier. Réussi au moins 5 jours sur 7, il monte la semaine suivante (deux montées au plus). Réussi 2 jours ou moins, il redescend.</p>
      <p>Ces seuils sont propres à l’application : ce ne sont pas des obligations religieuses.</p>
    </>,
  ],
  tenue: [
    'Journée tenue, journée réussie',
    <>
      <p>
        <strong>Tenue</strong> : le minimum. Les 5 prières à l’heure, 2 pages de Coran, les adhkar du matin et du soir, et vos propres priorités.
      </p>
      <p>
        <strong>Réussie</strong> (dorée) : en plus, tous les paliers du moment et les prières de votre phase à la mosquée.
      </p>
      <p>
        « {byRef('Bukhari 6464').t} » — {byRef('Bukhari 6464').r}
      </p>
    </>,
  ],
  plan: [
    'Comment marche le plan',
    <>
      <p>Trois phases ajoutent peu à peu les prières à la mosquée. Vous passez à la suivante après 20 jours réussis sur les 30 derniers.</p>
      <p>Pas de date limite, et une phase acquise ne se perd pas.</p>
    </>,
  ],
}

export function Help({ topic }: { topic: keyof typeof HELP }) {
  const [open, setOpen] = useState(false)
  const [title, body] = HELP[topic]
  return (
    <>
      <button type="button" aria-label={`Aide : ${title}`} onClick={() => setOpen(true)} className="flex size-11 shrink-0 items-center justify-center">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-surface2 text-sm font-bold text-muted normal-case">
          ?
        </span>
      </button>
      {open && (
        <Sheet title={title} onClose={() => setOpen(false)}>
          <div className="flex flex-col gap-3 text-base font-normal tracking-normal normal-case">{body}</div>
        </Sheet>
      )}
    </>
  )
}

import { useEffect, useState } from 'react'
import { addUrgeWin } from '../db/actions.ts'
import { clockText, nowSeconds, useClock } from '../lib/clock.ts'
import { buzz } from '../lib/haptics.ts'
import { Breathing } from './Breathing.tsx'
import { Reminder } from './Reminder.tsx'
import { Sheet } from './Sheet.tsx'

const ACTIONS = ['Faire les ablutions', 'Quitter la pièce 3 minutes', '15 pompes ou marcher', 'Lire 1 page de Coran']

export function SursautSheet({ onClose }: { onClose: () => void }) {
  // Heure de fin absolue : le chrono reste juste si le téléphone se met en veille.
  const [end, setEnd] = useState<number>()
  const [done, setDone] = useState<string[]>([])
  const [state, setState] = useState<'open' | 'saving' | 'won'>('open')
  const [breathing, setBreathing] = useState(true)
  const now = useClock(nowSeconds)
  const left = end === undefined ? undefined : Math.max(0, end - Math.max(now, nowSeconds()))
  const over = left === 0

  useEffect(() => {
    if (over) buzz([200, 100, 200])
  }, [over])

  if (state === 'won')
    return (
      <Sheet title="Victoire enregistrée" full onClose={onClose}>
        <p className="text-lg">Vous avez tenu bon. Chaque fois compte.</p>
        <button type="button" className="btn min-h-14 bg-emerald text-bg" onClick={onClose}>
          Revenir à ma journée
        </button>
      </Sheet>
    )

  if (breathing)
    return (
      <Sheet title="Sursaut" full onClose={onClose}>
        <Breathing onDone={() => setBreathing(false)} />
      </Sheet>
    )

  return (
    <Sheet title="Sursaut" full onClose={onClose}>
      <p className="text-muted">L’envie monte, puis elle redescend. Tenez quelques minutes.</p>
      {left === undefined ? (
        <div className="grid grid-cols-2 gap-2">
          {[5, 10].map((m) => (
            <button key={m} type="button" className="btn min-h-20 text-xl" onClick={() => setEnd(nowSeconds() + m * 60)}>
              {m} min
            </button>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2">
          <p role="timer" className="text-6xl font-semibold text-gold">
            {clockText(left).slice(3)}
          </p>
          {over && <p role="status">Temps écoulé.</p>}
          <button type="button" className="min-h-11 text-sm text-muted underline" onClick={() => setEnd(undefined)}>
            {over ? 'Relancer' : 'Arrêter le chrono'}
          </button>
        </div>
      )}
      <ul className="flex flex-col gap-2">
        {ACTIONS.map((a) => (
          <li key={a}>
            <button
              type="button"
              aria-pressed={done.includes(a)}
              onClick={() => setDone((list) => (list.includes(a) ? list.filter((x) => x !== a) : [...list, a]))}
              className={`btn min-h-12 w-full justify-start ${done.includes(a) ? 'text-emerald line-through' : ''}`}
            >
              {a}
            </button>
          </li>
        ))}
      </ul>
      <Reminder />
      <button
        type="button"
        disabled={state === 'saving'}
        className="btn min-h-14 bg-emerald text-lg text-bg"
        onClick={async () => {
          setState('saving')
          await addUrgeWin()
          buzz([30, 60, 30])
          setState('won')
        }}
      >
        J’ai tenu bon
      </button>
    </Sheet>
  )
}

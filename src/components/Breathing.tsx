import { useEffect, useState } from 'react'
import { nowSeconds, useClock } from '../lib/clock.ts'

// Inspirer 4 s, retenir 4 s, expirer 6 s : quatre cycles, soit un peu moins d'une minute.
const PHASES = [
  { name: 'Inspirez', seconds: 4, scale: 'scale-100' },
  { name: 'Retenez', seconds: 4, scale: 'scale-100' },
  { name: 'Expirez', seconds: 6, scale: 'scale-50' },
]
const CYCLE = 14
const TOTAL = CYCLE * 4

export function Breathing({ onDone }: { onDone: () => void }) {
  const [start] = useState(nowSeconds)
  const elapsed = Math.max(0, Math.max(useClock(nowSeconds), nowSeconds()) - start)
  const over = elapsed >= TOTAL
  useEffect(() => {
    if (over) onDone()
  }, [over, onDone])
  // Le cercle part petit puis grandit au premier rendu suivant.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 50)
    return () => clearTimeout(id)
  }, [])

  const t = elapsed % CYCLE
  const phase = PHASES[t < 4 ? 0 : t < 8 ? 1 : 2]
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-8 py-8">
      <div className="relative flex size-56 items-center justify-center">
        <div
          aria-hidden="true"
          style={{ transitionDuration: `${phase.seconds}s` }}
          className={`absolute inset-0 rounded-full border-2 border-gold bg-emerald/25 transition-transform ease-in-out motion-reduce:transition-none ${ready ? phase.scale : 'scale-50'}`}
        />
        <p role="status" className="relative font-serif text-2xl">
          {phase.name}
        </p>
      </div>
      <button type="button" className="min-h-11 text-muted underline" onClick={onDone}>
        Passer
      </button>
    </div>
  )
}

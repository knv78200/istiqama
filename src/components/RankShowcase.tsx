import { useProgress } from '../db/progress.ts'
import { RANKS, rankThreshold } from '../engine/progression.ts'
import { useClock } from '../lib/clock.ts'
import { localDate } from '../lib/date.ts'
import { Ornament } from './Ornament.tsx'

export function RankShowcase() {
  const p = useProgress(useClock(localDate))
  return (
    <details className="card">
      <summary className="min-h-11 content-center font-serif text-lg">Rangs et ornements</summary>
      <ul className="mt-3 grid grid-cols-2 gap-2">
        {RANKS.map((name, i) => {
          const unlocked = !!p && i < p.rank
          return (
            <li key={name} className={`flex flex-col items-center gap-1 rounded-xl border border-line p-3 ${unlocked ? '' : 'opacity-40'}`}>
              <Ornament rank={i + 1} className={`size-12 ${unlocked ? 'text-gold' : 'text-muted'}`} />
              <span className="font-serif">{name}</span>
              <span className="text-xs text-muted">{unlocked ? 'Débloqué' : `${rankThreshold(i + 1)} XP`}</span>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

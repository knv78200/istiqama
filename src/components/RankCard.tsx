import { Shield } from 'lucide-react'
import { useProgress } from '../db/progress.ts'
import { MAX_SHIELDS, RANKS, rankThreshold } from '../engine/progression.ts'
import { Ornament } from './Ornament.tsx'

export function RankCard({ date }: { date: string }) {
  const p = useProgress(date)
  if (!p) return null
  const next = p.rank < RANKS.length ? rankThreshold(p.rank + 1) : undefined
  const floor = rankThreshold(p.rank)
  const ratio = next ? Math.max(0, Math.min(1, (p.xp - floor) / (next - floor))) : 1
  return (
    <section aria-label="Progression" className="card flex items-center gap-3 p-3">
      <Ornament rank={p.rank} className="size-11 shrink-0 text-gold" />
      <div className="min-w-0 flex-1">
        <p className="flex justify-between gap-2">
          <span className="font-serif">{RANKS[p.rank - 1]}</span>
          <span className="text-sm text-muted">
            {p.xp}
            {next ? ` / ${next}` : ''} XP
          </span>
        </p>
        <div role="progressbar" aria-label="Progression vers le rang suivant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} className="my-1.5 h-1.5 overflow-hidden rounded-full bg-vide">
          <div className="h-full bg-linear-to-r from-emerald to-gold transition-[width] duration-700 motion-reduce:transition-none" style={{ width: `${ratio * 100}%` }} />
        </div>
        <p className="flex items-center justify-between text-xs text-muted">
          <span role="img" aria-label={`${p.shields} bouclier(s) sur ${MAX_SHIELDS}`} className="flex gap-1">
            {Array.from({ length: MAX_SHIELDS }, (_, i) => (
              <Shield key={i} aria-hidden="true" className={`size-4 ${i < p.shields ? 'fill-gold text-gold' : ''}`} />
            ))}
          </span>
          Multiplicateur x{p.multiplier.toLocaleString('fr-FR')}
        </p>
      </div>
    </section>
  )
}

import { Shield } from 'lucide-react'
import { useState } from 'react'
import { useProgress } from '../db/progress.ts'
import { MAX_SHIELDS, RANKS, rankThreshold } from '../engine/progression.ts'
import { number } from '../utils/formatFr.ts'
import { Ornament } from './Ornament.tsx'

export function RankCard({ date }: { date: string }) {
  const p = useProgress(date)
  const [help, setHelp] = useState(false)
  if (!p) return null
  const next = p.rank < RANKS.length ? rankThreshold(p.rank + 1) : undefined
  const floor = rankThreshold(p.rank)
  const ratio = next ? Math.max(0, Math.min(1, (p.xp - floor) / (next - floor))) : 1
  return (
    <section aria-label="Progression" className="rounded-2xl border border-line bg-surface1/70 px-3 py-1">
      <div className="flex items-center gap-2">
        <a href="#profil/rangs" className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
          <Ornament rank={p.rank} className="size-8 shrink-0 text-gold" />
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-2 text-sm">
              <span className="font-serif">{RANKS[p.rank - 1]}</span>
              <span className="text-muted">
                {number(p.xp)}
                {next ? ` / ${number(next)}` : ''} XP
              </span>
            </span>
            <span role="progressbar" aria-label="Progression vers le rang suivant" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} className="mt-1 block h-1 overflow-hidden rounded-full bg-vide">
              <span className="block h-full bg-linear-to-r from-emerald to-gold transition-[width] duration-700" style={{ width: `${ratio * 100}%` }} />
            </span>
          </span>
        </a>
        <button type="button" aria-expanded={help} aria-label={`${p.shields} bouclier sur ${MAX_SHIELDS}, explication`} onClick={() => setHelp(!help)} className="flex min-h-11 min-w-11 items-center justify-center gap-1 text-xs text-muted">
          <Shield aria-hidden="true" className={`size-4 ${p.shields ? 'fill-gold text-gold' : ''}`} />
          {p.shields}&#8239;/&#8239;{MAX_SHIELDS}
        </button>
      </div>
      {help && (
        <p className="pb-2 text-xs text-muted">
          1 bouclier gagné tous les 7 jours sans écart · il protège votre multiplicateur (actuel : ×{number(p.multiplier)}).
        </p>
      )}
    </section>
  )
}

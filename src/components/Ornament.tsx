/** Étoile dont le nombre de branches croît avec le rang (1 à 10). */
export function Ornament({ rank, className }: { rank: number; className?: string }) {
  const branches = rank + 3
  const points = Array.from({ length: branches * 2 }, (_, i) => {
    const angle = (i * Math.PI) / branches - Math.PI / 2
    const radius = i % 2 ? 11 : 19
    return `${(20 + radius * Math.cos(angle)).toFixed(1)},${(20 + radius * Math.sin(angle)).toFixed(1)}`
  }).join(' ')
  return (
    <svg aria-hidden="true" viewBox="0 0 40 40" className={className} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <polygon points={points} />
      <circle cx="20" cy="20" r="4" fill="currentColor" stroke="none" />
    </svg>
  )
}

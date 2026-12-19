import type { CONTENT } from '../data/content.ts'

export function DhikrList({ items }: { items: typeof CONTENT.adhkar }) {
  return (
    <ul className="flex flex-col divide-y divide-line">
      {items.map((d) => (
        <li key={d.ar} className="py-3">
          <p lang="ar" className="arabic">
            {d.ar}
          </p>
          <p>
            {d.fr} {d.n > 1 && <strong>×{d.n}</strong>}
          </p>
          <p className="text-sm text-muted">{d.r}</p>
        </li>
      ))}
    </ul>
  )
}

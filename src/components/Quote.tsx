export function Quote({ q }: { q: { t: string; r: string } }) {
  return (
    <figure className="card">
      <blockquote className="leading-relaxed">« {q.t} »</blockquote>
      <figcaption className="mt-2 text-sm text-muted">{q.r}</figcaption>
    </figure>
  )
}

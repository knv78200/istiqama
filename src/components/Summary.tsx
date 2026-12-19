/** Titre d'accordéon avec un résumé discret à droite. */
export function Summary({ title, badge }: { title: string; badge?: string | false }) {
  return (
    <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2">
      <span className="font-serif text-lg">{title}</span>
      <span className="truncate text-xs text-muted">{badge}</span>
    </summary>
  )
}

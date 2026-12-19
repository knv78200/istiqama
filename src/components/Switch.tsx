export function Switch({ label, on, onChange }: { label: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex min-h-11 w-full items-center justify-between gap-3 text-left">
      {label}
      <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 rounded-full p-1 ${on ? 'justify-end bg-emerald' : 'bg-vide'}`}>
        <span className="size-5 rounded-full bg-ink" />
      </span>
    </button>
  )
}

import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Toaster } from './Toaster.tsx'

// <dialog> natif : piège de focus, Échap et bouton retour d'Android fournis par le navigateur.
export function Sheet({ title, full, onClose, children }: { title: string; full?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])
  const size = full ? 'h-dvh max-h-none bg-bg' : 'mt-auto max-h-[90dvh] rounded-t-2xl border-t border-line bg-surface1'
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby={titleId} className={`mx-auto mb-0 w-full max-w-md text-ink backdrop:bg-black/70 ${size}`}>
      <div className="flex flex-col gap-4 p-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-[calc(env(safe-area-inset-bottom)+1rem)]">
        <div className="flex items-center justify-between gap-3">
          <h2 id={titleId} className="text-xl">
            {title}
          </h2>
          <button type="button" onClick={() => ref.current!.close()} aria-label="Fermer" className="btn size-11 px-0">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        {children}
      </div>
      <Toaster />
    </dialog>
  )
}

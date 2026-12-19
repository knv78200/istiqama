import { useSyncExternalStore } from 'react'
import { dismissToast, getToast, subscribeToast } from '../lib/toast.ts'

/** Présent dans la coquille et dans chaque feuille : une <dialog> modale masque tout le reste. */
export function Toaster() {
  const t = useSyncExternalStore(subscribeToast, getToast)
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-30 flex justify-center px-4">
      {t && (
        <div key={t.id} className="page pointer-events-auto flex w-full max-w-sm items-center justify-between gap-3 rounded-xl border border-gold/50 bg-surface2 py-1 pr-1 pl-4 text-sm shadow-lg shadow-black/50">
          {t.message}
          {t.undo && (
            <button
              type="button"
              className="min-h-11 px-3 font-semibold text-gold"
              onClick={() => {
                void t.undo!()
                dismissToast()
              }}
            >
              Annuler
            </button>
          )}
        </div>
      )}
    </div>
  )
}

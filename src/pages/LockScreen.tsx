import { Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { PinPad } from '../components/PinPad.tsx'
import type { Settings } from '../db/schema.ts'
import { hashPin } from '../lib/pin.ts'

export function LockScreen({ settings, onUnlock }: { settings: Settings; onUnlock: () => void }) {
  const [error, setError] = useState('')
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current!.open) ref.current!.showModal()
  }, [])
  return (
    // Modale ouverte en dernier : elle passe au-dessus d'une feuille « Sursaut » restée ouverte.
    <dialog
      ref={ref}
      onCancel={(e) => e.preventDefault()}
      onClose={(e) => e.currentTarget.isConnected && e.currentTarget.showModal()}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-bg text-ink"
    >
      <div className="flex h-full flex-col items-center justify-center gap-6 px-4">
      <Lock aria-hidden="true" className="size-8 text-gold" />
      <h1 className="text-2xl">Istiqama</h1>
      <PinPad
        title="Saisissez votre code"
        error={error}
        onPin={async (pin) => {
          if ((await hashPin(pin, settings.pinSalt ?? '')) === settings.pinHash) onUnlock()
          else setError('Code incorrect.')
        }}
      />
      </div>
    </dialog>
  )
}

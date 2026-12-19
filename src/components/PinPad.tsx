import { useId, useState } from 'react'

export function PinPad({ title, error, onPin }: { title: string; error?: string; onPin: (pin: string) => void }) {
  const [value, setValue] = useState('')
  const inputId = useId()
  return (
    <div className="flex flex-col items-center gap-3">
      <label htmlFor={inputId}>{title}</label>
      <input
        id={inputId}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        autoFocus
        value={value}
        onChange={(e) => {
          const next = e.target.value.replace(/\D/g, '').slice(0, 4)
          setValue(next.length === 4 ? '' : next)
          if (next.length === 4) onPin(next)
        }}
        className="w-40 rounded-xl border border-line bg-surface2 py-3 text-center text-2xl tracking-[0.5em]"
      />
      {error && (
        <p role="alert" className="text-sm text-partielle">
          {error}
        </p>
      )}
    </div>
  )
}

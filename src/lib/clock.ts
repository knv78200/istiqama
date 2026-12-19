import { useEffect, useState } from 'react'

export const nowSeconds = () => Math.floor(Date.now() / 1000)

export const clockText = (totalSeconds: number) => {
  const s = Math.max(0, totalSeconds)
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
  return parts.map((n) => String(n).padStart(2, '0')).join(':')
}

// React ignore la mise à jour quand la valeur ne change pas : `useClock(localDate)` ne redessine qu'à minuit.
export function useClock<T>(read: () => T): T {
  const [value, setValue] = useState(read)
  useEffect(() => {
    // Appeler read() ici : passé tel quel à setValue, il recevrait l'ancienne valeur en argument.
    const timer = setInterval(() => setValue(read()), 1000)
    return () => clearInterval(timer)
  }, [read])
  return value
}

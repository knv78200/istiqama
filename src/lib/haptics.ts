let enabled = true
export const setHaptics = (on: boolean) => void (enabled = on)

// iOS n'expose pas l'API de vibration : l'absence est silencieuse.
export const buzz = (pattern: number | number[] = 10) => void (enabled && navigator.vibrate?.(pattern))

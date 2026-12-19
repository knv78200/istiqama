export type Toast = { id: number; message: string; undo?: () => unknown }

let current: Toast | undefined
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()
const emit = (next?: Toast) => {
  current = next
  listeners.forEach((f) => f())
}

export const getToast = () => current
export const subscribeToast = (f: () => void) => {
  listeners.add(f)
  return () => void listeners.delete(f)
}
export const dismissToast = () => emit()
export function toast(message: string, undo?: Toast['undo']) {
  clearTimeout(timer)
  emit({ id: Date.now(), message, undo })
  timer = setTimeout(dismissToast, 5000)
}

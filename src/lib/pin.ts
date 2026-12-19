// Verrou d'écran seulement : 4 chiffres se devinent hors ligne, les données ne sont pas chiffrées.
const hex = (bytes: Uint8Array) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')

export const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)))

export async function hashPin(pin: string, salt: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + pin))
  return hex(new Uint8Array(digest))
}

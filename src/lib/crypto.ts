// Sauvegardes chiffrées : AES-GCM 256 bits, clé dérivée du mot de passe par PBKDF2.
const ITERATIONS = 310_000

export const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function key(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey'])
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function encrypt(json: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(password, salt, ITERATIONS), new TextEncoder().encode(json))
  return JSON.stringify({ app: 'istiqama', encrypted: 1, iterations: ITERATIONS, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)) })
}

/** Un ancien fichier non chiffré ressort tel quel. */
export async function decrypt(text: string, password: string): Promise<string> {
  let file
  try {
    file = JSON.parse(text)
  } catch {
    return text // la validation de l'import dira pourquoi
  }
  if (file?.app !== 'istiqama' || file.encrypted !== 1) return text
  if (!password) throw new Error('Sauvegarde refusée : ce fichier est chiffré, saisissez son mot de passe.')
  if (!(Number.isInteger(file.iterations) && file.iterations <= 5_000_000)) throw new Error('Sauvegarde refusée : fichier chiffré invalide.')
  try {
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromBase64(file.iv) }, await key(password, fromBase64(file.salt), file.iterations), fromBase64(file.data))
    return new TextDecoder().decode(plain)
  } catch {
    throw new Error('Sauvegarde refusée : mot de passe incorrect ou fichier abîmé.')
  }
}

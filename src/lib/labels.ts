// Tout libellé sensible passe par ici pour respecter le mode discret.
const SENSITIVE = {
  cat_a: ['Regard / images', 'Écart A'],
  cat_b: ['Acte', 'Écart B'],
} as const

export type SensitiveKey = keyof typeof SENSITIVE

export const label = (key: SensitiveKey, discreet: boolean): string => SENSITIVE[key][discreet ? 1 : 0]

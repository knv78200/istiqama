// Tout libellé sensible passe par ici pour respecter le mode discret.
const SENSITIVE = {
  cat_a: ['Regard / images', 'Écart A'],
  cat_b: ['Acte', 'Écart B'],
  sos: ['J’ai envie de retomber', 'Pause'],
  protection: ['Protection du téléphone', 'Réglages du téléphone'],
  trap: ['Supprimer les applications qui vous font tomber', 'Supprimer les applications à risque'],
} as const

export type SensitiveKey = keyof typeof SENSITIVE

export type CategoryNames = Partial<Record<SensitiveKey | `${SensitiveKey}_discreet`, string>>
let custom: CategoryNames = {}
export const setCategoryNames = (names: CategoryNames = {}) => void (custom = names)

// En mode discret, seul le libellé discret (personnalisé ou neutre) est utilisé.
export const label = (key: SensitiveKey, discreet: boolean): string =>
  (discreet ? custom[`${key}_discreet`] : custom[key])?.trim() || SENSITIVE[key][discreet ? 1 : 0]

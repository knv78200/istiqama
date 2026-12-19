// Schéma strict des hadiths : partagé entre l'application et les scripts (Node exécute ce fichier tel quel).
export const RECUEILS = ['Bukhari', 'Muslim', '40 an-Nawawi', 'Riyad as-Salihin'] as const
export const MOODS = ['consolation', 'repentir', 'espoir', 'lutte', 'priere_groupe', 'constance'] as const
export const PERTINENCES = ['soutien', 'exhortation', 'etiquette_fiqh'] as const
export const PLACEHOLDER = '[À REMPLACER PAR TEXTE VÉRIFIÉ]'

export type Recueil = (typeof RECUEILS)[number]
export type Mood = (typeof MOODS)[number]

export type Hadith = {
  id: string
  recueil: Recueil
  reference: string
  chapitre: string
  titre_court: string
  texte_fr: string
  categorie_principale: string
  tags: string[]
  mood: Mood
  short_for_urge: boolean
  a_verifier: boolean
  source_url?: string
  pertinence?: (typeof PERTINENCES)[number]
}

const text = (v: unknown) => typeof v === 'string' && v.trim() !== ''
const bool = (v: unknown) => typeof v === 'boolean'

const FIELDS: Record<keyof Hadith, (v: unknown) => boolean> = {
  id: text,
  recueil: (v) => (RECUEILS as readonly unknown[]).includes(v),
  reference: text,
  chapitre: text,
  titre_court: text,
  texte_fr: text,
  categorie_principale: text,
  tags: (v) => Array.isArray(v) && v.every(text),
  mood: (v) => (MOODS as readonly unknown[]).includes(v),
  short_for_urge: bool,
  a_verifier: bool,
  source_url: (v) => v === undefined || (typeof v === 'string' && /^https:\/\/\S+$/.test(v)),
  pertinence: (v) => v === undefined || (PERTINENCES as readonly unknown[]).includes(v),
}

/** Renvoie la liste des problèmes ; vide si le fichier est conforme. */
export function hadithErrors(data: unknown): string[] {
  if (!Array.isArray(data)) return ['le fichier doit contenir un tableau JSON']
  const errors: string[] = []
  const ids = new Set<string>()
  const texts = new Map<string, string>()

  data.forEach((item: unknown, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return errors.push(`entrée ${index + 1} : ce n’est pas un objet`)
    const row = item as Record<string, unknown>
    const name = typeof row.id === 'string' && row.id ? row.id : `entrée ${index + 1}`
    for (const [key, valid] of Object.entries(FIELDS)) if (!valid(row[key])) errors.push(`${name} : champ « ${key} » manquant ou invalide`)
    for (const key of Object.keys(row)) if (!Object.hasOwn(FIELDS, key)) errors.push(`${name} : champ inconnu « ${key} »`)

    if (typeof row.id === 'string') {
      if (ids.has(row.id)) errors.push(`${name} : identifiant en double`)
      ids.add(row.id)
    }
    if (typeof row.texte_fr === 'string') {
      const key = row.texte_fr.trim().replace(/\s+/g, ' ').toLowerCase()
      const twin = texts.get(key)
      if (twin) errors.push(`${name} : même texte que ${twin}`)
      else texts.set(key, name)
    }
    if (typeof row.reference === 'string' && /https?:|www\./i.test(row.reference)) errors.push(`${name} : URL dans la référence (champ source_url)`)
    if (typeof row.reference === 'string' && /Bayhaqi|Adab Al Moufrad|Tarikh/i.test(row.reference)) errors.push(`${name} : référence hors des recueils admis`)
    if (row.a_verifier === false && typeof row.texte_fr === 'string' && (row.texte_fr.trim().length < 20 || /(\.\.\.|…|,)$/.test(row.texte_fr.trim())))
      errors.push(`${name} : texte vide ou tronqué`)
    if (row.a_verifier === false && JSON.stringify(row).includes(PLACEHOLDER))
      errors.push(`${name} : un emplacement réservé doit garder a_verifier à true`)
  })
  return errors
}

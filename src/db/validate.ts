import { shape, TABLES, type Rows, type TableName } from './schema.ts'

export const SCHEMA_VERSION = 8
// La v1 n'écrivait que les réglages, et les v3 à v8 n'ajoutent que des champs facultatifs : tout reste lisible.
const READABLE: unknown[] = [1, 2, 3, 4, 5, 6, 7, SCHEMA_VERSION]

export type Backup = {
  app: 'istiqama'
  schemaVersion: typeof SCHEMA_VERSION
  exportedAt: string
  data: { [N in TableName]: Rows[N][] }
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const fail = (reason: string): never => {
  throw new Error(`Sauvegarde refusée : ${reason}.`)
}

/** Valide entièrement le fichier avant qu'une seule donnée ne soit touchée. */
export function parseBackup(json: string): Backup {
  let file: unknown
  try {
    file = JSON.parse(json)
  } catch {
    fail('ce n’est pas un fichier JSON lisible')
  }
  if (!isObject(file) || file.app !== 'istiqama') return fail('ce fichier ne vient pas d’Istiqama')
  if (!READABLE.includes(file.schemaVersion)) fail(`version de schéma non prise en charge (${String(file.schemaVersion)})`)
  if (typeof file.exportedAt !== 'string') fail('date d’export manquante')
  const data = file.data
  if (!isObject(data)) return fail('données manquantes')
  for (const name of Object.keys(data)) if (!Object.hasOwn(TABLES, name)) fail(`table inconnue « ${name} »`)

  for (const [name, { index, fields }] of Object.entries(TABLES)) {
    const rows = data[name]
    if (!Array.isArray(rows)) fail(`table « ${name} » manquante`)
    const keyFields = index.split(',')[0].replace(/[+[\]]+/g, ' ').trim().split(' ')
    const seen = new Set<string>()
    const isRow = shape(fields)
    for (const row of rows as unknown[]) {
      if (!isRow(row)) fail(`ligne invalide dans « ${name} »`)
      const key = JSON.stringify(keyFields.map((k) => (row as Record<string, unknown>)[k]))
      if (seen.has(key)) fail(`doublon dans « ${name} »`)
      seen.add(key)
    }
  }
  return file as Backup
}

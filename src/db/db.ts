import Dexie, { type Table } from 'dexie'
import { useLiveQuery } from 'dexie-react-hooks'
import { TABLES, type Rows, type Settings, type TableName } from './schema.ts'

export const db = new Dexie('istiqama') as Dexie & { [N in TableName]: Table<Rows[N]> }

// Tout changement d'index passe par une nouvelle version(n) : ne pas modifier la version 1.
db.version(1).stores(Object.fromEntries(Object.entries(TABLES).map(([name, t]) => [name, t.index])))

const DEFAULT_SETTINGS: Settings = { id: 'app', discreet: false }

export const getSettings = async () => (await db.settings.get('app')) ?? DEFAULT_SETTINGS

export const useSettings = () => useLiveQuery(getSettings)

export const saveSettings = (patch: Partial<Settings>) =>
  db.transaction('rw', db.settings, async () => {
    await db.settings.put({ ...(await getSettings()), ...patch })
  })

export async function requestPersistence() {
  // Absent hors HTTPS / localhost ; un refus n'empêche pas l'application de fonctionner.
  if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist()
}

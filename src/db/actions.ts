import { localDate, localTime } from '../lib/date.ts'
import { db, getSettings, saveSettings } from './db.ts'
import type { Category, Objective, PrayerKey, PrayerStatus, Rows, Trigger } from './schema.ts'

// Les clés « ++id » sont attribuées par Dexie : on ajoute les lignes sans `id`.
const add = <T extends 'objectives' | 'incidents' | 'urgeWins'>(table: T, row: Omit<Rows[T], 'id'>) =>
  db.table<Omit<Rows[T], 'id'>, number>(table).add(row)

export const setPrayer = (date: string, prayer: PrayerKey, status: PrayerStatus | undefined) =>
  status ? db.prayerLogs.put({ date, prayer, status }) : db.prayerLogs.where({ date, prayer }).delete()

const DEFAULT_OBJECTIVES = [
  { title: 'Lire 2 pages de Coran', group: 'socle' },
  { title: 'Istighfar', group: 'progressif', target: 100 },
  { title: 'Téléphone hors de la chambre le soir', group: 'bouclier' },
] as const

/** Seulement sur une table vide : un objectif désactivé n'est jamais recréé. */
export const ensureDefaultObjectives = () =>
  db.transaction('rw', db.objectives, async () => {
    if (await db.objectives.count()) return
    for (const o of DEFAULT_OBJECTIVES) await add('objectives', { ...o, active: true, createdOn: localDate() })
  })

export const setObjectiveDone = (date: string, objectiveId: number, done: boolean) =>
  db.objectiveLogs.put({ date, objectiveId, done })

/** Transaction : des appuis rapprochés s'additionnent sans se perdre. Renvoie true si la cible vient d'être atteinte. */
export const addCount = (date: string, { id, target = 0 }: Objective, step: number) =>
  db.transaction('rw', db.objectiveLogs, async () => {
    const before = (await db.objectiveLogs.where({ date, objectiveId: id }).first())?.count ?? 0
    const count = before + step
    await db.objectiveLogs.put({ date, objectiveId: id, count, done: count >= target })
    return before < target && count >= target
  })

export const resetCount = (date: string, objectiveId: number) =>
  db.objectiveLogs.put({ date, objectiveId, count: 0, done: false })

type ObjectiveInput = Pick<Objective, 'title' | 'group' | 'target' | 'until' | 'active'> & { id?: number }

export const saveObjective = ({ id, ...fields }: ObjectiveInput) =>
  db.transaction('rw', db.objectives, db.objectiveLogs, async () => {
    const today = localDate()
    if (id === undefined) return void (await add('objectives', { ...fields, createdOn: today, targetSince: today }))
    const before = (await db.objectives.get(id))!
    const targetSince = fields.target === before.target ? before.targetSince : today
    // Fusion : les champs absents du formulaire (échéance, date de cible) sont conservés.
    await db.objectives.put({ ...before, ...fields, targetSince })
    // Une nouvelle cible s'applique au compteur du jour, pas à l'historique.
    const log = await db.objectiveLogs.where({ date: today, objectiveId: id }).first()
    if (log?.count !== undefined && fields.target) await db.objectiveLogs.put({ ...log, done: log.count >= fields.target })
  })

/** Ne plus montrer une proposition jusqu'à la date donnée incluse. */
export const dismissProposal = (id: string, until: string) =>
  db.transaction('rw', db.settings, async () => {
    const others = ((await getSettings()).dismissed ?? []).filter((d) => d.id !== id && d.until >= localDate())
    await saveSettings({ dismissed: [...others, { id, until }] })
  })

export const toggleFavorite = (hadithId: string) =>
  db.transaction('rw', db.settings, async () => {
    const list = (await getSettings()).favorites ?? []
    await saveSettings({ favorites: list.includes(hadithId) ? list.filter((x) => x !== hadithId) : [...list, hadithId] })
  })

/** Une note par hadith, rattachée à son id : elle survit aux imports. Vide = supprimée. */
export const saveHadithNote = (hadithId: string, text: string) =>
  db.transaction('rw', db.hadithNotes, async () => {
    const existing = await db.hadithNotes.where('hadithId').equals(hadithId).first()
    if (!text.trim()) return void (existing && (await db.hadithNotes.delete(existing.id)))
    const row = { hadithId, date: localDate(), text }
    if (existing) await db.hadithNotes.update(existing.id, row)
    else await db.table<typeof row, number>('hadithNotes').add(row)
  })

export const markRepented = (incidentId: number) => db.incidents.update(incidentId, { repented: true })

export const addIncident = (date: string, time: string, category: Category, triggers: Trigger[]) =>
  add('incidents', { date, time, category, triggers })

export const updateIncident = (id: number, time: string, category: Category, triggers: Trigger[]) =>
  db.incidents.update(id, { time, category, triggers })

export const deleteIncident = (id: number) => db.incidents.delete(id)

/** Note vide = pas de ligne, pour que la journée redevienne « vide ». */
export const saveNote = (date: string, note: string) =>
  note.trim() ? db.dayLogs.put({ date, note }) : db.dayLogs.delete(date)

export const addUrgeWin = () => add('urgeWins', { date: localDate(), time: localTime() })

/** Des objectifs seuls ne comptent pas : ils sont créés d'office. */
export async function hasUserData() {
  const tables = [db.dayLogs, db.prayerLogs, db.objectiveLogs, db.incidents, db.urgeWins, db.hadithNotes]
  for (const table of tables) if (await table.filter((r) => !('isDemo' in r && r.isDemo)).first()) return true
  return false
}

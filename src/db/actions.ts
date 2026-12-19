import { hasEntry } from '../engine/dayStatus.ts'
import { LIGHT_DAYS_PER_MONTH, type ImposedKey } from '../engine/plan.ts'
import { localDate, localTime } from '../lib/date.ts'
import { db, getSettings, saveSettings } from './db.ts'
import type { Category, Objective, PrayerKey, PrayerStatus, Rows, Trigger } from './schema.ts'

// Les clés « ++id » sont attribuées par Dexie : on ajoute les lignes sans `id`.
const add = <T extends 'objectives' | 'incidents' | 'urgeWins'>(table: T, row: Omit<Rows[T], 'id'>) =>
  db.table<Omit<Rows[T], 'id'>, number>(table).add(row)

/** Les écritures annulables renvoient de quoi revenir à l'état précédent. */
export async function setPrayer(date: string, prayer: PrayerKey, status: PrayerStatus | undefined) {
  const before = await db.prayerLogs.where({ date, prayer }).first()
  if (status) await db.prayerLogs.put({ date, prayer, status })
  else await db.prayerLogs.where({ date, prayer }).delete()
  return () => (before ? db.prayerLogs.put(before) : db.prayerLogs.where({ date, prayer }).delete())
}

/** Rattrapage : la prière reste « manquée » dans l'historique. */
export async function setQada(date: string, prayer: PrayerKey, qada: boolean) {
  const row = await db.prayerLogs.where({ date, prayer }).first()
  if (row) await db.prayerLogs.put({ ...row, qada })
}

const DEFAULT_OBJECTIVES = [{ title: 'Téléphone hors de la chambre le soir', group: 'bouclier' }] as const

const DAY_SHIELD = { title: 'Pause sans écran de 10 min en journée', group: 'bouclier' } as const
const DEFAULTS_VERSION = 3

/** Défauts sur une table vide, puis mises à niveau une seule fois : rien de supprimé n'est recréé. */
export const ensureDefaultObjectives = () =>
  db.transaction('rw', db.objectives, db.objectiveLogs, db.dayLogs, db.settings, async () => {
    const create = (o: Pick<Objective, 'title' | 'group' | 'target' | 'unit'>) => add('objectives', { ...o, active: true, createdOn: localDate() })
    const fresh = !(await db.objectives.count())
    if (fresh) for (const o of DEFAULT_OBJECTIVES) await create(o)
    else if (((await getSettings()).defaultsVersion ?? 1) >= DEFAULTS_VERSION) return
    const all = await db.objectives.toArray()
    // La lecture du Coran passe d'une case à un compteur de pages ; les jours déjà cochés restent validés.
    for (const o of all) {
      const pages = !o.target && o.group === 'socle' && /coran/i.test(o.title) && /pages?/i.test(o.title)
      if (pages) await db.objectives.update(o.id, { unit: 'page', target: Number(/\d+/.exec(o.title)?.[0] ?? 1), title: 'Lecture du Coran' })
    }
    if (!all.some((o) => o.title === DAY_SHIELD.title)) await create(DAY_SHIELD)
    await startPlan()
    await saveSettings({ defaultsVersion: DEFAULTS_VERSION })
  })

/** v3 : le Coran et l'istighfar deviennent des objectifs imposés ; la saisie du jour suit, l'historique reste. */
async function startPlan() {
  const today = localDate()
  for (const o of await db.objectives.toArray()) {
    // Les Rawatib ont désormais leur palier : l’ancienne case ferait doublon.
    if (o.active && o.title === 'Rawatib') await db.objectives.update(o.id, { active: false })
    const key = o.unit === 'page' && o.title === 'Lecture du Coran' ? 'coran' : o.target && o.title === 'Istighfar' ? 'istighfar' : undefined
    if (!key || !o.active) continue
    await db.objectives.update(o.id, { active: false })
    const log = await objectiveLog(today, o.id)
    if (!log) continue
    const value = log.count ?? (log.done ? o.target! : 0)
    if (value) await putDay(today, { [key]: value })
    await db.objectiveLogs.where({ date: today, objectiveId: o.id }).delete()
  }
  const { planStart, prayer } = await getSettings()
  // Réglage de calcul jamais personnalisé : on passe au calendrier de la mosquée.
  const untouched = prayer?.method === 'uoif' && Object.values(prayer.adjustments).every((n) => !n)
  await saveSettings({ planStart: planStart ?? today, ...(untouched && { prayer: { ...prayer, method: 'mosquee' as const } }) })
}

type DayPatch = Partial<Omit<Rows['dayLogs'], 'date' | 'isDemo' | 'status'>>

/** Écrit dans la ligne du jour ; sans rien de saisi, pas de ligne et la journée redevient « vide ». */
async function putDay(date: string, patch: DayPatch) {
  const row = { ...(await db.dayLogs.get(date)), ...patch, date }
  // Une ligne fictive réécrite par l'utilisateur devient réelle.
  delete row.isDemo
  if (hasEntry(row) || row.intention?.trim() || row.light) await db.dayLogs.put(row)
  else await db.dayLogs.delete(date)
}

/** Ajoute à un compteur du jour (le pas peut être négatif) et renvoie de quoi annuler. */
export const addDayValue = (date: string, key: ImposedKey | 'tasbih', step: number, max = 100_000) =>
  db.transaction('rw', db.dayLogs, async () => {
    const before = (await db.dayLogs.get(date))?.[key] ?? 0
    const value = Math.min(max, Math.max(0, before + step))
    await putDay(date, { [key]: value })
    return { before, value, undo: () => db.transaction('rw', db.dayLogs, () => putDay(date, { [key]: before })) }
  })

export const setDayFlag = (date: string, key: 'am' | 'pm' | 'fast', on: boolean) => db.transaction('rw', db.dayLogs, () => putDay(date, { [key]: on }))

/** Jour allégé (maladie, voyage) : limité par mois. Renvoie false si la limite est atteinte. */
export const setLightDay = (date: string, light: boolean) =>
  db.transaction('rw', db.dayLogs, async () => {
    const month = date.slice(0, 7)
    const used = await db.dayLogs.where('date').between(`${month}-01`, `${month}-31`, true, true).filter((d) => !!d.light && d.date !== date).count()
    if (light && used >= LIGHT_DAYS_PER_MONTH) return false
    await putDay(date, { light })
    return true
  })

const objectiveLog = (date: string, objectiveId: number) => db.objectiveLogs.where({ date, objectiveId }).first()
const restoreLog = (date: string, objectiveId: number, before: Rows['objectiveLogs'] | undefined) => () =>
  before ? db.objectiveLogs.put(before) : db.objectiveLogs.where({ date, objectiveId }).delete()

export async function setObjectiveDone(date: string, objectiveId: number, done: boolean) {
  const before = await objectiveLog(date, objectiveId)
  await db.objectiveLogs.put({ date, objectiveId, done })
  return restoreLog(date, objectiveId, before)
}

/** Transaction : des appuis rapprochés s'additionnent sans se perdre. `step` peut être négatif. */
export const addCount = (date: string, { id, target = 0 }: Objective, step: number) =>
  db.transaction('rw', db.objectiveLogs, async () => {
    const row = await objectiveLog(date, id)
    // Un objectif coché avant de devenir un compteur vaut sa cible.
    const before = row?.count ?? (row?.done ? target : 0)
    const count = Math.max(0, before + step)
    await db.objectiveLogs.put({ date, objectiveId: id, count, done: count >= target })
    return { reached: before < target && count >= target, undo: restoreLog(date, id, row) }
  })

export async function resetCount(date: string, objectiveId: number) {
  const before = await objectiveLog(date, objectiveId)
  await db.objectiveLogs.put({ date, objectiveId, count: 0, done: false })
  return restoreLog(date, objectiveId, before)
}

type ObjectiveInput = Pick<Objective, 'title' | 'group' | 'target' | 'unit' | 'until' | 'active'> & { id?: number }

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

export async function toggleFavorite(hadithId: string): Promise<() => Promise<unknown>> {
  await db.transaction('rw', db.settings, async () => {
    const list = (await getSettings()).favorites ?? []
    await saveSettings({ favorites: list.includes(hadithId) ? list.filter((x) => x !== hadithId) : [...list, hadithId] })
  })
  return () => toggleFavorite(hadithId)
}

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

export async function deleteIncident(id: number) {
  const before = await db.incidents.get(id)
  await db.incidents.delete(id)
  return () => (before ? db.incidents.put(before) : undefined)
}

export const saveDayText = (date: string, patch: { note?: string; intention?: string }) =>
  db.transaction('rw', db.dayLogs, () => putDay(date, patch))

export const addUrgeWin = (date = localDate(), time = localTime(), note?: string) => add('urgeWins', { date, time, ...(note && { note }) })
export const deleteUrgeWin = (id: number) => db.urgeWins.delete(id)

/** Des objectifs seuls ne comptent pas : ils sont créés d'office. */
export async function hasUserData() {
  const tables = [db.dayLogs, db.prayerLogs, db.objectiveLogs, db.incidents, db.urgeWins, db.hadithNotes]
  for (const table of tables) if (await table.filter((r) => !('isDemo' in r && r.isDemo)).first()) return true
  return false
}

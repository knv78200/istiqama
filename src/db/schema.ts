// Source unique du schéma : index Dexie, types TypeScript et validation des sauvegardes.
type Check<T> = (v: unknown) => v is T

const check = <T>(test: (v: unknown) => boolean) => test as Check<T>
const text = check<string>((v) => typeof v === 'string')
const id = check<string>((v) => typeof v === 'string' && v.length > 0)
const int = check<number>((v) => Number.isSafeInteger(v) && (v as number) >= 0)
const bool = check<boolean>((v) => typeof v === 'boolean')
const oneOf = <const T extends string>(...values: T[]) => check<T>((v) => values.includes(v as T))
const opt = <T>(c: Check<T>) => check<T | undefined>((v) => v === undefined || c(v))
const hex = (length: number) => check<string>((v) => typeof v === 'string' && v.length === length && /^[0-9a-f]+$/.test(v))
const between = (min: number, max: number) => check<number>((v) => typeof v === 'number' && v >= min && v <= max)
const minutes = check<number>((v) => Number.isInteger(v) && Math.abs(v as number) <= 60)
const time = check<string>((v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v))
const listOf = <T>(c: Check<T>) => check<T[]>((v) => Array.isArray(v) && v.every(c))

type Fields = Record<string, Check<unknown>>
/** Objet sans champ inconnu et dont chaque champ est valide. */
export const shape = <F extends Fields>(fields: F) =>
  check<RowOf<F>>(
    (v) =>
      typeof v === 'object' &&
      v !== null &&
      !Array.isArray(v) &&
      Object.keys(v).every((k) => Object.hasOwn(fields, k)) &&
      Object.entries(fields).every(([k, test]) => test((v as Record<string, unknown>)[k])),
  )

export const PRAYER_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const
export const PRAYER_STATUSES = ['mosquee', 'maison', 'retard', 'manquee'] as const
export const GROUPS = ['socle', 'progressif', 'bouclier'] as const
export const CATEGORIES = ['cat_a', 'cat_b'] as const
export const TRIGGERS = ['ennui', 'fatigue', 'ecran', 'stress', 'solitude', 'soir'] as const

const lead = check<number>((v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 60)
const reminders = shape({ fajr: opt(lead), dhuhr: opt(lead), asr: opt(lead), maghrib: opt(lead), isha: opt(lead) })

const categoryNames = shape({ cat_a: opt(text), cat_b: opt(text), cat_a_discreet: opt(text), cat_b_discreet: opt(text) })

const prayerPrefs = shape({
  method: oneOf('mosquee', 'uoif', 'mwl'),
  // Au-delà de 65°, plusieurs horaires ne sont plus calculables.
  latitude: between(-65, 65),
  longitude: between(-180, 180),
  place: text,
  adjustments: shape({ fajr: minutes, dhuhr: minutes, asr: minutes, maghrib: minutes, isha: minutes }),
})

export const isDate = check<string>((v) => {
  const m = typeof v === 'string' && /^(\d{4})-(\d{2})-(\d{2})$/.exec(v)
  if (!m) return false
  const d = new Date(+m[1], +m[2] - 1, +m[3])
  return d.getFullYear() === +m[1] && d.getMonth() === +m[2] - 1 && d.getDate() === +m[3]
})
const dateTime = check<string>(
  (v) => typeof v === 'string' && isDate(v.slice(0, 10)) && /^T([01]\d|2[0-3]):[0-5]\d$/.test(v.slice(10)),
)

export const TABLES = {
  settings: {
    index: 'id',
    fields: { id: oneOf('app'), discreet: bool, pinHash: opt(hex(64)), pinSalt: opt(hex(32)), lastBackupAt: opt(dateTime), prayer: opt(prayerPrefs), prayersRequired: opt(between(1, 5)), dismissed: opt(listOf(shape({ id, until: isDate }))), favorites: opt(listOf(id)), reminders: opt(reminders), vibrations: opt(bool), reducedMotion: opt(bool), hijriOffset: opt(between(-2, 2)), hadithSize: opt(between(0, 2)), autoLock: opt(oneOf('now', '1', '5', 'never')), categoryNames: opt(categoryNames), showFiqh: opt(bool), coranBookmark: opt(text), defaultsVersion: opt(int), planStart: opt(isDate), phaseFloor: opt(between(1, 3)), riskTime: opt(time), bedtime: opt(time), bedtimeGoal: opt(time), protection: opt(listOf(id)), welcomed: opt(bool), extraReminders: opt(listOf(oneOf('adhkar', 'risk', 'bed'))) },
  },
  // `status` n'est plus écrit (déduit par engine/dayStatus) ; gardé pour relire les anciens fichiers.
  dayLogs: {
    index: 'date',
    fields: { date: isDate, status: opt(oneOf('reussie', 'partielle', 'ecart', 'vide')), note: opt(text), intention: opt(text), isDemo: opt(bool), coran: opt(int), istighfar: opt(int), salawat: opt(int), rawatib: opt(int), tasbih: opt(int), am: opt(bool), pm: opt(bool), light: opt(bool), fast: opt(bool) },
  },
  prayerLogs: {
    index: '[date+prayer], date',
    fields: { date: isDate, prayer: oneOf(...PRAYER_KEYS), status: oneOf(...PRAYER_STATUSES), qada: opt(bool), isDemo: opt(bool) },
  },
  objectives: {
    index: '++id',
    fields: {
      id: int,
      title: id,
      group: oneOf(...GROUPS),
      target: opt(int),
      unit: opt(oneOf('page')),
      targetSince: opt(isDate),
      until: opt(isDate),
      active: bool,
      createdOn: isDate,
    },
  },
  objectiveLogs: { index: '[date+objectiveId], date', fields: { date: isDate, objectiveId: int, done: bool, count: opt(int), isDemo: opt(bool) } },
  incidents: {
    index: '++id, date, category',
    fields: { id: int, date: isDate, time, category: oneOf(...CATEGORIES), triggers: listOf(oneOf(...TRIGGERS)), note: opt(text), repented: opt(bool), isDemo: opt(bool) },
  },
  urgeWins: { index: '++id, date', fields: { id: int, date: isDate, time, note: opt(text), isDemo: opt(bool) } },
  progressState: { index: 'id', fields: { id: oneOf('me'), xp: int, level: int, shields: int } },
  // Inutilisée : les hadiths viennent de src/data/hadiths.json. Gardée pour relire les sauvegardes.
  hadiths: { index: 'id', fields: { id, text: id, source: id, reference: opt(text) } },
  hadithNotes: { index: '++id, hadithId', fields: { id: int, hadithId: id, date: isDate, text } },
}

export type TableName = keyof typeof TABLES
type Value<C> = C extends Check<infer T> ? T : never
type RowOf<F> = { [K in keyof F as undefined extends Value<F[K]> ? never : K]: Value<F[K]> } & {
  [K in keyof F as undefined extends Value<F[K]> ? K : never]?: Value<F[K]>
}
export type Rows = { [N in TableName]: RowOf<(typeof TABLES)[N]['fields']> }
export type Settings = Rows['settings']
export type PrayerPrefs = NonNullable<Settings['prayer']>
export type PrayerKey = (typeof PRAYER_KEYS)[number]
export type PrayerStatus = (typeof PRAYER_STATUSES)[number]
export type Objective = Rows['objectives']
export type Category = (typeof CATEGORIES)[number]
export type Trigger = (typeof TRIGGERS)[number]

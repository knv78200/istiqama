import { addDays, localDate } from '../lib/date.ts'
import { db } from './db.ts'
import { PRAYER_KEYS, type Rows } from './schema.ts'

const tables = () => [db.dayLogs, db.prayerLogs, db.objectiveLogs, db.incidents, db.urgeWins]
const isDemo = (r: object) => 'isDemo' in r && r.isDemo === true

/** 21 jours avant aujourd'hui. Une date qui a déjà une saisie, vraie ou fictive, n'est pas touchée. */
export const loadDemo = () =>
  db.transaction('rw', [...tables(), db.objectives], async () => {
    const objectives = await db.objectives.filter((o) => o.active).toArray()
    let added = 0
    for (let i = 1; i <= 21; i++) {
      const date = localDate(addDays(new Date(), -i))
      const used = await Promise.all(tables().map((t) => t.where('date').equals(date).count()))
      if (used.some(Boolean)) continue
      added++
      const partial = i % 5 === 2
      await db.prayerLogs.bulkAdd(
        PRAYER_KEYS.slice(0, partial ? 3 : 5).map((prayer, k) => ({
          date,
          prayer,
          status: partial && k === 0 ? 'manquee' : (i + k) % 6 === 0 ? 'mosquee' : (i + k) % 7 === 0 ? 'retard' : 'maison',
          isDemo: true,
        })),
      )
      await db.objectiveLogs.bulkAdd(
        objectives.map((o) => ({
          date,
          objectiveId: o.id,
          done: !partial,
          ...(o.target && { count: partial ? Math.floor(o.target / 3) : o.target }),
          isDemo: true,
        })),
      )
      if (i % 7 === 3)
        await db.table<Omit<Rows['incidents'], 'id'>>('incidents').add({ date, time: '23:15', category: i % 2 ? 'cat_a' : 'cat_b', triggers: ['ecran', 'soir'], isDemo: true })
      if (i % 4 === 1) await db.table<Omit<Rows['urgeWins'], 'id'>>('urgeWins').add({ date, time: '22:40', isDemo: true })
      if (i === 2) await db.dayLogs.add({ date, note: 'Note fictive de démonstration.', isDemo: true })
    }
    return added
  })

export const purgeDemo = () =>
  db.transaction('rw', tables(), async () => {
    for (const table of tables()) await table.filter(isDemo).delete()
  })

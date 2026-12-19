import type { Objective } from '../db/schema.ts'

export const GROUP_NAMES: Record<Objective['group'], string> = { socle: 'Socles', progressif: 'Progressifs', bouclier: 'Boucliers' }

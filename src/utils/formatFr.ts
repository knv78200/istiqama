// Espace fine insécable avant les signes doubles, insécable dans les guillemets.
export const typo = (s: string) =>
  s.replaceAll("'", '’').replace(/ +([;?!])/g, '\u202f$1').replace(/ +:/g, '\u00a0:').replace(/« */g, '«\u00a0').replace(/ *»/g, '\u00a0»')

export const number = (n: number) => n.toLocaleString('fr-FR')
/** En français, 0 et 1 sont au singulier. */
export const pluralize = (n: number, one: string, many: string) => `${number(n)} ${n < 2 ? one : many}`
export const percent = (v: number | undefined) => (v === undefined ? '—' : `${v}\u00a0%`)

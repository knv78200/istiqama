// Classement manuel du corpus initial : [pertinence, mood, tags]. Les autres entrées gardent le leur.
const s = 'soutien', x = 'exhortation', f = 'etiquette_fiqh'
const c = 'constance', e = 'espoir', r = 'repentir', g = 'priere_groupe', l = 'lutte', k = 'consolation'
const rows = {
  157: [f, g, ['mosquee']], 170: [s, e, ['espoir']], 172: [f, g, ['mosquee']], 174: [x, e, ['lutte']], 203: [f, c, ['constance']],
  224: [x, r, ['repentir']], 229: [s, e, ['espoir']], 259: [f, c, ['constance']], 287: [s, c, ['constance', 'priere_groupe']], 289: [s, e, ['espoir']],
  305: [s, c, ['constance']], 313: [s, e, ['espoir', 'consolation']], 318: [s, e, ['espoir']], 338: [x, r, ['repentir', 'lutte']], 353: [s, g, ['mosquee', 'priere_groupe']],
  396: [s, g, ['priere_groupe', 'mosquee']], 420: [f, c, ['constance']], 427: [f, c, ['constance']], 430: [f, g, ['mosquee']], 437: [f, g, ['mosquee']],
  448: [s, g, ['mosquee']], 493: [s, e, ['espoir']], 505: [s, e, ['espoir', 'repentir']], 600: [f, c, ['constance']], 660: [s, r, ['repentir', 'espoir', 'constance']],
  820: [s, r, ['repentir', 'espoir']], 851: [s, c, ['constance']], 949: [f, c, ['constance']], 1053: [s, k, ['consolation', 'espoir']], 1154: [x, e, ['lutte']],
  1207: [s, e, ['espoir']], 1213: [x, c, ['constance', 'lutte']], 1268: [x, r, ['repentir']], 1469: [s, r, ['repentir', 'espoir']], 1533: [s, k, ['consolation', 'repentir']],
  1612: [s, r, ['repentir', 'espoir']], 1687: [s, g, ['mosquee', 'espoir']], 1741: [x, c, ['constance']], 1790: [s, e, ['espoir']], 1829: [f, c, ['constance']],
  1903: [f, c, ['constance']], 2015: [x, r, ['repentir']], 2204: [s, c, ['fajr_icha', 'constance', 'espoir']], 2423: [f, g, ['priere_groupe']], 2569: [s, c, ['constance', 'espoir', 'repentir']],
  2971: [f, g, ['mosquee']], 2979: [f, c, ['constance']], 2985: [s, g, ['mosquee', 'constance']], 3102: [s, e, ['espoir', 'constance']], 3125: [x, r, ['repentir', 'lutte']],
  3495: [s, e, ['espoir']], 4123: [s, r, ['repentir', 'espoir']], 5143: [s, r, ['repentir', 'espoir']], 5468: [x, r, ['repentir', 'lutte']],
}
export const CLASSEMENT = Object.fromEntries(Object.entries(rows).map(([id, row]) => [`hdj-${id}`, row]))

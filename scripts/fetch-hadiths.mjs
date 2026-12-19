// Récupère les hadiths de Boukhari et Mouslim publiés sur hadithdujour.com (reprise autorisée : non commerciale,
// sans modification, source citée). Les textes sont copiés, jamais reformulés.
// Usage : node scripts/fetch-hadiths.mjs <dossier-cache> <sortie.json>, puis npm run import:hadiths -- sortie.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hadithErrors } from '../src/types/hadith.ts'

const SITE = 'https://www.hadithdujour.com'
const WEAK = '75' // « Les ahadiths faibles » : jamais repris.
const CATEGORIES = {
  1: 'Croyance', 115: 'Explication du Coran', 56: 'La famille, les enfants et le voisinage', 63: 'La maladie, la mort, les funérailles',
  42: 'La science et la propagation de l’Islam', 69: 'L’ascétisme', 71: 'Le commerce, le travail et les dettes', 53: 'Le comportement et la salutation',
  60: 'Le mariage et le couple', 49: 'Le rappel et les invocations', 70: 'Le repentir', 72: 'Les aliments et les repas',
  45: 'Les bonnes actions et les mauvaises actions', 73: 'Les habits et les parures', 48: 'Les jours, les nuits et les mois méritoires', 74: 'Les rêves',
  29: 'La purification', 30: 'L’appel à la prière', 34: 'Le ‘Id', 33: 'Le vendredi', 31: 'La prière', 32: 'Les mosquées et la prière en commun',
  35: 'Les prières surérogatoires', 27: 'Les adorations', 28: 'La prière',
}
// Sujets de règles pratiques : masqués par défaut dans l'application, sauf s'ils portent un rappel.
const FIQH = ['56', '63', '71', '53', '60', '72', '73', '74', '27', '29', '30', '34', '33', '28']

const [cache, out] = process.argv.slice(2)
if (!cache || !out) throw new Error('usage : node scripts/fetch-hadiths.mjs <dossier-cache> <sortie.json>')
mkdirSync(cache, { recursive: true })

const decoder = new TextDecoder('windows-1252')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failures = 0

async function page(url, name) {
  const file = join(cache, name)
  if (existsSync(file)) return decoder.decode(readFileSync(file))
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; lecteur)' }, signal: AbortSignal.timeout(30000) })
      // Un refus du site s'arrête là : on n'insiste pas.
      if (res.status === 403 || res.status === 429) {
        console.error(`Le site refuse (${res.status}) : arrêt.`)
        process.exit(1)
      }
      if (!res.ok) throw new Error(String(res.status))
      const bytes = Buffer.from(await res.arrayBuffer())
      writeFileSync(file, bytes)
      await sleep(120)
      return decoder.decode(bytes)
    } catch {
      await sleep(1500 * attempt)
    }
  }
  if (++failures > 80) {
    console.error('Trop d’échecs : arrêt.')
    process.exit(1)
  }
}

async function pool(items, worker, size = 3) {
  let next = 0
  await Promise.all(Array.from({ length: size }, async () => {
    while (next < items.length) await worker(items[next++])
  }))
}

const links = (html = '') => [...html.matchAll(/https?:\/\/www\.hadithdujour\.com\/hadiths\/hadith-sur-[^'"<> ]*?_(\d+)\.asp/g)].map((m) => [m[1], m[0].replace(/^http:/, 'https:')])

const NAMED = { quot: '"', amp: '&', lt: '<', gt: '>', nbsp: ' ', rsquo: '’', lsquo: '‘', laquo: '«', raquo: '»', hellip: '…', eacute: 'é', egrave: 'è', agrave: 'à', ecirc: 'ê', ccedil: 'ç', icirc: 'î', ocirc: 'ô', ugrave: 'ù', acirc: 'â' }
const plain = (html) =>
  html
    .replace(/\s+/g, ' ')
    .replace(/<(br|\/p|\/div)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n] ?? m)
    .split('\n')
    .map((l) => l.replace(/ {2,}/g, ' ').trim())
    .filter(Boolean)
    .join('\n')

/** Renvoie l'entrée, ou la raison de l'écarter. */
function parse(html, id, url, category) {
  const start = html.indexOf('conteneurHadith')
  const title = /<h1>([\s\S]*?)<\/h1>/.exec(html.slice(start))
  if (start < 0 || !title) return 'page illisible'
  const titre = plain(title[1])
  if (/\d\s*\/\s*\d/.test(titre)) return 'série en plusieurs parties'
  let inner = html.slice(start + title.index + title[0].length)
  inner = inner.slice(0, inner.search(/<div|<\/div>/i))
  inner = inner.replace(/<b>\s*<i>\s*<font color=.?green[\s\S]*?<\/i>\s*<\/b>/i, '')

  const reds = [...inner.matchAll(/(?:<b>\s*)?<font color=['"]?red['"]?[^>]*>([\s\S]*?)<\/font>(?:\s*<\/b>)?/gi)].filter((m) => /Rapport/i.test(m[1]))
  if (reds.length !== 1) return 'référence absente ou multiple'
  const reference = plain(reds[0][1]).replace(/\n/g, ' ').replace(/^\(\s*/, '').replace(/\s*\)\s*\.?$/, '')
  if (!/^Rapporté par (l['’]imam )?(Al[- ])?(Boukhar[iy]|Mouslim)\b/i.test(reference)) {
    if (process.env.DEBUG && /boukhari|mouslim/i.test(reference)) console.error('REF', reference.slice(0, 90))
    return 'autre recueil'
  }
  if (/adab|moufrad|mufrad|tarikh|mou.?allaq|ta.?liq|mouqadima|muqadima|introduction|chama[ïi]l|daoud|tirmidhi|nasa|maja|ahmed|ahmad|tabar|hakim|bayha|hib+an|darimi|malik n|albani/i.test(reference)) return 'référence mêlée'
  if (!/n°\s*\d/.test(reference)) return 'sans numéro'

  // Les lignes de renvoi (listes de liens, « Voir également… ») précèdent parfois le hadith : elles n'en font pas partie.
  const body = inner
    .slice(0, reds[0].index)
    .split(/<br[^>]*>/i)
    .filter((line) => !(/<a /i.test(line) && plain(line.replace(/<a [\s\S]*?<\/a>/gi, '')).length < 30))
    .join('<br>')
  let text = plain(body).replace(/^((Voir|Consulter|Télécharger|NOUVEAU)\b.*\n)+/i, '')
  // Un hadith s'ouvre sur son rapporteur ; le reste est un article ou un dossier.
  if (!/^(D['’]après|[^\n«]{2,80}\(qu['’]Allah)/.test(text)) return 'pas un hadith seul'
  // Notes du site : on garde les explications ; les renvois vers des documents PDF partent avec leur appel de note.
  const notes = []
  for (const chunk of inner.slice(reds[0].index + reds[0][0].length).split(/(?=\((?:\d{1,2}|\*{1,3})\)\s)/)) {
    const marker = /^\((\d{1,2}|\*{1,3})\)/.exec(chunk.trim())
    if (!marker) continue
    if (/<a /i.test(chunk)) text = text.replace(new RegExp(` ?\\(${marker[1].replaceAll('*', '\\*')}\\)`, 'g'), '')
    else notes.push(plain(chunk).replace(/\n/g, ' '))
  }
  // Un appel de note sans sa note n'apporte rien à l'écran.
  for (const [call] of text.matchAll(/\((\d{1,2}|\*{1,3})\)/g)) if (!notes.some((n) => n.startsWith(call))) text = text.replaceAll(` ${call}`, '')
  if (text.length < 60 || text.length > 1400) return 'trop court ou trop long'
  if (/(\.\.\.|…|,|:)$/.test(text) || /&[a-z#0-9]+;|https?:|www\./i.test([text, ...notes].join(' '))) return 'texte incomplet'
  if (/n['’]est pas authentique|hadith (est )?(très )?faible|est inventé|document|cliquez|le lien|les liens/i.test(`${titre} ${text} ${notes.join(' ')}`)) return 'douteux ou renvoi'

  const all = `${titre} ${text}`.toLowerCase()
  const tags = [
    ['repentir', /repent|pardon|péché/],
    ['espoir', /miséricord|paradis|récompens/],
    ['consolation', /patien|épreuve|malheur|afflig|affliction|tristesse|souci|maladie/],
    ['lutte', /chaytan|diable|satan|passion|colère|fornication|désobéi/],
    ['dhikr', /subhan|hamdoulil|la ilaha|évocation|invocation|dhikr/],
    ['coran', /\bcoran\b|sourate|verset/],
    ['mosquee', /mosquée/],
    ['priere_groupe', /prière en (groupe|commun)|congrégation/],
    ['fajr_icha', /\bfajr\b|\bsobh\b|\b['‘]?icha\b|\bisha\b/],
    ['baisser_regard', /le regard|fornication|chasteté/],
  ].filter(([, re]) => re.test(all)).map(([tag]) => tag)
  const warm = /miséricord|paradis|pardon|patien|repent|récompens/.test(all)
  const pertinence = FIQH.includes(category) && !warm ? 'etiquette_fiqh' : /enfer|châtiment|maudi|malédiction|interdit/.test(all) ? 'exhortation' : 'soutien'
  if (!tags.length || (tags.length === 1 && tags[0] === 'mosquee')) tags.push('constance')
  const mood = ['repentir', 'espoir', 'consolation', 'lutte', 'priere_groupe'].find((m) => tags.includes(m)) ?? 'constance'
  const name = CATEGORIES[category] ?? 'Divers'

  const entry = {
    id: `hdj-${id}`,
    recueil: /^Rapporté par (l['’]imam )?(Al[- ])?Boukhar[iy]/i.test(reference) ? 'Bukhari' : 'Muslim',
    reference,
    chapitre: name,
    titre_court: titre,
    texte_fr: [text, ...notes].join('\n'),
    categorie_principale: name,
    tags,
    mood,
    short_for_urge: pertinence === 'soutien' && text.length <= 350 && tags.some((t) => ['lutte', 'espoir', 'repentir'].includes(t)),
    a_verifier: false,
    // Certaines adresses du site contiennent une espace insécable (octet A0 en windows-1252).
    source_url: url.replaceAll('\u00a0', '%A0'),
    pertinence,
  }
  return hadithErrors([entry]).length ? 'refusé par le contrôle' : entry
}

const have = JSON.parse(readFileSync(new URL('../src/data/hadiths.json', import.meta.url), 'utf8'))

// 1. Liste complète.
const first = await page(`${SITE}/hadiths/index.asp`, 'index-1.html')
const last = Math.max(1, ...[...(first ?? '').matchAll(/index\.asp\?page=(\d+)/g)].map((m) => Number(m[1])))
const urls = new Map(links(first))
await pool(Array.from({ length: last - 1 }, (_, i) => i + 2), async (n) => {
  for (const [id, url] of links(await page(`${SITE}/hadiths/index.asp?page=${n}`, `index-${n}.html`))) urls.set(id, url)
})
console.log(`${urls.size} hadiths listés sur ${last} pages`)

// 2. Catégorie de chacun. Les sous-catégories passent avant leur rubrique ; les faibles avant tout.
const category = new Map()
for (const cat of [WEAK, ...Object.keys(CATEGORIES).filter((c) => c !== '27' && c !== '28'), '27', '28']) {
  const seen = new Set()
  for (let n = 1; n <= 200; n++) {
    const found = links(await page(`${SITE}/hadiths-categorie.asp?id=${cat}&page=${n}`, `cat-${cat}-${n}.html`)).filter(([id]) => !seen.has(id))
    if (!found.length) break
    for (const [id] of found) {
      seen.add(id)
      if (!category.has(id)) category.set(id, cat)
    }
  }
  console.log(`catégorie ${cat} : ${seen.size}`)
}

// 3. Les pages.
const known = new Set(have.map((h) => h.id))
const todo = [...urls].filter(([id]) => !known.has(`hdj-${id}`) && category.get(id) !== WEAK)
// Comparaison sans apostrophes ni espaces : le nettoyage typographique les uniformise.
const textKey = (s) => s.replace(/['’\s]/g, '').toLowerCase()
const texts = new Set(have.map((h) => textKey(h.texte_fr)))
const entries = []
const skipped = {}
let done = 0
await pool(todo, async ([id, url]) => {
  const html = await page(url, `h-${id}.html`)
  const result = html ? parse(html, id, url, category.get(id)) : 'page inaccessible'
  if (typeof result === 'string') skipped[result] = (skipped[result] ?? 0) + 1
  else entries.push(result)
  if (++done % 500 === 0) console.log(`${done}/${todo.length}, ${entries.length} retenus`)
})

entries.sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)))
const unique = entries.filter((h) => {
  const key = textKey(h.texte_fr)
  return !texts.has(key) && texts.add(key)
})
writeFileSync(out, JSON.stringify(unique, null, 2) + '\n')
console.log(`${unique.length} retenus, ${entries.length - unique.length} doublons`, skipped)

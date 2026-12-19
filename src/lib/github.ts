import { toBase64 } from './crypto.ts'
// Seule sortie réseau de l'application, vers api.github.com, uniquement sur action de l'utilisateur.
export type GithubConfig = { repo: string; path: string; token: string }

// Dans localStorage et non dans la base : le token n'entre jamais dans une sauvegarde.
const KEY = 'istiqama-github'
export const loadGithub = (): GithubConfig => ({ repo: '', path: 'backup.json', token: '', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') })
export const storeGithub = (c: GithubConfig) => localStorage.setItem(KEY, JSON.stringify(c))
export const forgetGithub = () => localStorage.removeItem(KEY)

export function configError({ repo, path, token }: GithubConfig): string | undefined {
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || repo.split('/').some((p) => /^\.+$/.test(p))) return 'Dépôt attendu sous la forme propriétaire/nom.'
  if (!path || path.split('/').some((p) => !p || p === '.' || p === '..')) return 'Chemin de fichier invalide.'
  if (!/^[\x21-\x7e]+$/.test(token)) return 'Token manquant ou mal copié.'
}


const MESSAGES: Record<number, string> = {
  401: 'Token refusé ou expiré.',
  403: 'Accès refusé : vérifiez les droits « Contents : lecture et écriture » du token.',
  404: 'Dépôt ou fichier introuvable.',
  409: 'Le fichier a changé sur GitHub : réessayez.',
}

async function call(c: GithubConfig, suffix: string, init: RequestInit & { accept?: string } = {}) {
  const error = configError(c)
  if (error) throw new Error(error)
  let response: Response
  try {
    response = await fetch(`https://api.github.com/repos/${c.repo}${suffix}`, {
      ...init,
      cache: 'no-store',
      headers: { Authorization: `Bearer ${c.token}`, Accept: init.accept ?? 'application/vnd.github+json' },
    })
  } catch {
    throw new Error('GitHub est injoignable : vérifiez la connexion.')
  }
  return response
}
const failure = (status: number) => new Error(MESSAGES[status] ?? `GitHub a répondu ${status}.`)
const contents = (path: string) => `/contents/${path.split('/').map(encodeURIComponent).join('/')}`

export async function pushBackup(c: GithubConfig, json: string) {
  const repo = await call(c, '')
  if (!repo.ok) throw failure(repo.status)
  // Des données intimes et non chiffrées : jamais vers un dépôt public.
  if ((await repo.json()).private !== true) throw new Error('Ce dépôt n’est pas privé : envoi annulé.')

  const current = await call(c, contents(c.path), { accept: 'application/vnd.github.object+json' })
  if (!current.ok && current.status !== 404) throw failure(current.status)
  const sha: string | undefined = current.ok ? (await current.json()).sha : undefined

  const response = await call(c, contents(c.path), {
    method: 'PUT',
    body: JSON.stringify({ message: 'Sauvegarde Istiqama', content: toBase64(new TextEncoder().encode(json)), sha }),
  })
  if (!response.ok) throw failure(response.status)
}

/** Vérifie l'accès sans rien écrire. */
export async function testConnection(c: GithubConfig): Promise<string> {
  const repo = await call(c, '')
  if (!repo.ok) throw failure(repo.status)
  if ((await repo.json()).private !== true) throw new Error('Attention : ce dépôt est public, aucun envoi ne sera fait.')
  const file = await call(c, contents(c.path), { accept: 'application/vnd.github.object+json' })
  if (!file.ok && file.status !== 404) throw failure(file.status)
  return file.ok ? 'Connexion réussie : une sauvegarde existe déjà.' : 'Connexion réussie : aucun fichier pour l’instant.'
}

export async function pullBackup(c: GithubConfig): Promise<string> {
  const response = await call(c, contents(c.path), { accept: 'application/vnd.github.raw+json' })
  if (!response.ok) throw failure(response.status)
  return response.text()
}

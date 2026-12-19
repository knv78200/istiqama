import { useState, type ReactNode } from 'react'
import { importBackupJSON, markBackupDone } from '../db/backup.ts'
import { configError, forgetGithub, loadGithub, pullBackup, pushBackup, storeGithub, testConnection, type GithubConfig } from '../lib/github.ts'

const field = 'min-h-11 w-full rounded-xl border border-line bg-surface2 px-3'

type Props = {
  confirmImport: (exportedAt: string) => boolean
  seal: () => Promise<string>
  unseal: (text: string) => Promise<string>
}

export function GithubSync({ confirmImport, seal, unseal }: Props) {
  const [config, setConfig] = useState(loadGithub)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(action: () => Promise<string>) {
    const error = configError(config)
    if (error) return setMessage(error)
    storeGithub(config)
    setBusy(true)
    setMessage('En cours…')
    try {
      setMessage(await action())
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Échec.')
    } finally {
      setBusy(false)
    }
  }

  const input = (key: keyof GithubConfig, name: ReactNode, props: { type?: string; placeholder?: string }) => (
    <label className="flex flex-col gap-1">
      {name}
      <input {...props} value={config[key]} autoCapitalize="none" autoComplete="off" spellCheck={false} onChange={(e) => setConfig({ ...config, [key]: e.target.value.trim() })} className={field} />
    </label>
  )

  return (
    <details className="rounded-xl border border-line p-3">
      <summary className="min-h-11 content-center">Sync manuelle GitHub privé</summary>
      <div className="mt-2 flex flex-col gap-3 text-sm">
        <p className="text-muted">
          Facultatif. Le token reste sur cet appareil et n’est envoyé qu’à api.github.com. La sauvegarde part <strong>non chiffrée</strong> si le chiffrement n’est pas coché, et
          GitHub conserve les anciennes versions. Utilisez un dépôt privé réservé à cela.
        </p>
        {input('repo', 'Dépôt (propriétaire/nom)', { placeholder: 'moi/istiqama-sauvegarde' })}
        {input('path', 'Chemin du fichier', {})}
        {input('token', 'Token fine-grained', { type: 'password' })}
        <button type="button" disabled={busy} className="btn" onClick={() => run(() => testConnection(config))}>
          Tester la connexion
        </button>
        <button
          type="button"
          disabled={busy}
          className="btn"
          onClick={() =>
            run(async () => {
              await pushBackup(config, await seal())
              await markBackupDone()
              return 'Sauvegarde envoyée.'
            })
          }
        >
          Envoyer ma sauvegarde
        </button>
        <button
          type="button"
          disabled={busy}
          className="btn"
          onClick={() => run(async () => ((await importBackupJSON(await unseal(await pullBackup(config)), confirmImport)) ? 'Sauvegarde récupérée.' : 'Import annulé.'))}
        >
          Récupérer ma sauvegarde
        </button>
        <button
          type="button"
          disabled={busy}
          className="min-h-11 text-muted underline"
          onClick={() => {
            forgetGithub()
            setConfig(loadGithub())
            setMessage('Token et réglages effacés de cet appareil.')
          }}
        >
          Effacer le token
        </button>
        <p role="status">{message}</p>
      </div>
    </details>
  )
}

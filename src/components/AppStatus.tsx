import { useEffect, useState } from 'react'
import { version } from '../../package.json'
import { canInstall, promptInstall } from '../lib/pwa.ts'
import { number } from '../utils/formatFr.ts'
import { Summary } from './Summary.tsx'

const mb = (bytes = 0) => `${number(Math.round(bytes / 1024 / 102.4) / 10)} Mo`

export function AppStatus() {
  const [storage, setStorage] = useState('…')
  const [message, setMessage] = useState('')
  const [installable, setInstallable] = useState(canInstall)
  useEffect(() => {
    void (async () => {
      if (!navigator.storage?.estimate) return setStorage('indisponible')
      const [kept, { usage, quota }] = await Promise.all([navigator.storage.persisted(), navigator.storage.estimate()])
      setStorage(`${kept ? 'persistant' : 'non garanti'} · ${mb(usage)} sur ${mb(quota)}`)
    })()
  }, [])

  async function update() {
    const registration = await navigator.serviceWorker?.getRegistration()
    if (!registration) return setMessage('Mise à jour indisponible ici.')
    try {
      await registration.update()
      setMessage(registration.installing || registration.waiting ? 'Nouvelle version en cours d’installation.' : 'Vous avez la dernière version.')
    } catch {
      setMessage('Vérification impossible hors connexion.')
    }
  }

  return (
    <details className="card">
      <Summary title="Application et stockage" badge={`v${version}`} />
      <div className="mt-3 flex flex-col gap-2 text-sm">
        <p>Stockage : {storage}</p>
        <button type="button" className="btn" onClick={update}>
          Vérifier les mises à jour
        </button>
        {installable && (
          <button type="button" className="btn bg-emerald text-bg" onClick={() => void promptInstall().then(() => setInstallable(false))}>
            Installer l’application
          </button>
        )}
        <p role="status">{message}</p>
      </div>
    </details>
  )
}

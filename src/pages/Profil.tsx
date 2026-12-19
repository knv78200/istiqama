import { Download, Pencil, Upload } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { AdvancedSettings } from '../components/AdvancedSettings.tsx'
import { GithubSync } from '../components/GithubSync.tsx'
import { Guide } from '../components/Guide.tsx'
import { ReminderExport } from '../components/ReminderExport.tsx'
import { ObjectiveSettings } from '../components/ObjectiveSettings.tsx'
import { PinPad } from '../components/PinPad.tsx'
import { RankShowcase } from '../components/RankShowcase.tsx'
import { PrayerSettings } from '../components/PrayerSettings.tsx'
import { exportBackupJSON, importBackupJSON, markBackupDone } from '../db/backup.ts'
import { AppStatus } from '../components/AppStatus.tsx'
import { Preferences } from '../components/Preferences.tsx'
import { Switch } from '../components/Switch.tsx'
import { saveSettings } from '../db/db.ts'
import { CATEGORIES, type Settings } from '../db/schema.ts'
import { loadSnapshot } from '../db/snapshot.ts'
import { dailyCsv } from '../lib/csv.ts'
import { importRappel } from '../db/rappel.ts'
import { decrypt, encrypt } from '../lib/crypto.ts'
import { isBackupStale, localDate } from '../lib/date.ts'
import { pluralize } from '../utils/formatFr.ts'
import { download } from '../lib/download.ts'
import { label } from '../lib/labels.ts'
import { hashPin, newSalt } from '../lib/pin.ts'

const field = 'mt-1 min-h-11 w-full rounded-xl border border-line bg-surface2 px-3'
const frenchDateTime = (local: string) => new Date(local).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

export function Profil({ settings }: { settings: Settings }) {
  return (
    <div className="flex flex-col gap-4">
      <RankShowcase />
      <PrayerSettings prefs={settings.prayer} />
      <ObjectiveSettings />
      <ReminderExport settings={settings} />
      <Preferences settings={settings} />
      <Privacy settings={settings} />
      <PinSection settings={settings} />
      <BackupSection settings={settings} />
      <Guide />
      <AdvancedSettings />
      <AppStatus />
    </div>
  )
}

function Privacy({ settings }: { settings: Settings }) {
  const [editing, setEditing] = useState(false)
  const names = settings.categoryNames ?? {}
  return (
    <section className="card flex flex-col gap-2">
      <h2 className="text-lg">Confidentialité</h2>
      <Switch label="Mode discret" on={settings.discreet} onChange={(discreet) => void saveSettings({ discreet })} />
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-muted">
          Catégories : {label('cat_a', settings.discreet)} · {label('cat_b', settings.discreet)}
        </p>
        <button type="button" aria-label="Renommer les catégories" aria-expanded={editing} onClick={() => setEditing(!editing)} className="flex size-11 shrink-0 items-center justify-center text-muted">
          <Pencil aria-hidden="true" className="size-4" />
        </button>
      </div>
      {editing &&
        CATEGORIES.flatMap((c, i) =>
          ([c, `${c}_discreet`] as const).map((key) => (
            <label key={key} className="text-sm">
              Catégorie {i ? 'B' : 'A'}
              {key.endsWith('discreet') ? ', en mode discret' : ''}
              <input
                defaultValue={names[key]}
                placeholder={label(c, key.endsWith('discreet'))}
                onChange={(e) => void saveSettings({ categoryNames: { ...names, [key]: e.target.value } })}
                className={field}
              />
            </label>
          )),
        )}
    </section>
  )
}

type Step = { kind: 'idle' } | { kind: 'new' } | { kind: 'confirm'; first: string } | { kind: 'remove' }

function PinSection({ settings }: { settings: Settings }) {
  const [step, setStep] = useState<Step>({ kind: 'idle' })
  const [error, setError] = useState('')
  const go = (next: Step, message = '') => {
    setStep(next)
    setError(message)
  }

  async function onPin(pin: string) {
    if (step.kind === 'new') return go({ kind: 'confirm', first: pin })
    if (step.kind === 'confirm') {
      if (pin !== step.first) return go({ kind: 'new' }, 'Les deux codes diffèrent, recommencez.')
      const pinSalt = newSalt()
      await saveSettings({ pinSalt, pinHash: await hashPin(pin, pinSalt) })
      return go({ kind: 'idle' })
    }
    if ((await hashPin(pin, settings.pinSalt ?? '')) !== settings.pinHash) return setError('Code incorrect.')
    await saveSettings({ pinSalt: undefined, pinHash: undefined })
    go({ kind: 'idle' })
  }

  const titles = { new: 'Nouveau code à 4 chiffres', confirm: 'Confirmez le code', remove: 'Code actuel' }

  return (
    <section className="card flex flex-col gap-3">
      <h2 className="text-lg">Code PIN</h2>
      <p className="text-sm text-muted">
        Masque l’écran sans chiffrer les données. Code oublié : il faudra effacer les données du site, pensez à exporter.
      </p>
      {!crypto.subtle ? (
        <p className="text-sm text-partielle">Le code PIN nécessite une connexion sécurisée (HTTPS).</p>
      ) : step.kind === 'idle' ? (
        <button type="button" className="btn" onClick={() => go({ kind: settings.pinHash ? 'remove' : 'new' })}>
          {settings.pinHash ? 'Désactiver le code' : 'Activer un code'}
        </button>
      ) : (
        <>
          <PinPad key={step.kind} title={titles[step.kind]} error={error} onPin={onPin} />
          <button type="button" className="btn" onClick={() => go({ kind: 'idle' })}>
            Annuler
          </button>
        </>
      )}
      {settings.pinHash && (
        <label className="text-sm">
          Verrouillage automatique
          <select value={settings.autoLock ?? ''} onChange={(e) => void saveSettings({ autoLock: (e.target.value || undefined) as Settings['autoLock'] })} className={field}>
            <option value="now">Immédiat, dès que l’application est quittée</option>
            <option value="">Après 30 secondes</option>
            <option value="1">Après 1 minute</option>
            <option value="5">Après 5 minutes</option>
            <option value="never">Jamais (seulement au lancement)</option>
          </select>
        </label>
      )}
    </section>
  )
}

function BackupSection({ settings }: { settings: Settings }) {
  const [message, setMessage] = useState('')
  const [encrypted, setEncrypted] = useState(false)
  const [password, setPassword] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const section = useRef<HTMLElement>(null)
  const stale = isBackupStale(settings.lastBackupAt)

  // Arrivée depuis le bandeau de « Aujourd'hui ».
  useEffect(() => {
    if (location.hash.endsWith('/sauvegarde')) section.current?.scrollIntoView()
  }, [])

  async function seal() {
    if (!encrypted) return exportBackupJSON()
    if (password.length < 8) throw new Error('Choisissez un mot de passe d’au moins 8 caractères.')
    return encrypt(await exportBackupJSON(), password)
  }
  const unseal = (text: string) => decrypt(text, password)

  async function onExport() {
    setMessage('')
    try {
      download(`istiqama-${localDate()}.backup.json`, await seal(), 'application/json')
      await markBackupDone()
      setMessage('Fichier de sauvegarde créé.')
    } catch (e) {
      setMessage(e instanceof Error && e.message.startsWith('Choisissez') ? e.message : 'L’export a échoué.')
    }
  }

  const confirmImport = (exportedAt: string) =>
    confirm(`Remplacer TOUTES les données actuelles par la sauvegarde du ${frenchDateTime(exportedAt)} ? C’est définitif.`)

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setMessage('')
    try {
      const done = await importBackupJSON(await unseal(await file.text()), confirmImport)
      setMessage(done ? 'Sauvegarde importée.' : 'Import annulé.')
    } catch (e) {
      const known = e instanceof Error && e.message.startsWith('Sauvegarde refusée')
      setMessage(known ? e.message : 'L’import a échoué, vos données sont inchangées.')
    } finally {
      input.value = '' // permet de rechoisir le même fichier
    }
  }

  async function onRappel(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    try {
      setMessage(`Historique de « rappel » ajouté : ${pluralize(await importRappel(await file.text()), 'jour', 'jours')}.`)
    } catch (e) {
      const known = e instanceof Error && e.message.startsWith('Sauvegarde refusée')
      setMessage(known ? e.message : 'L’import a échoué, vos données sont inchangées.')
    } finally {
      input.value = ''
    }
  }

  async function onCsv() {
    download(`istiqama-${localDate()}.csv`, dailyCsv(await loadSnapshot('0000-00-00', '9999-99-99')), 'text/csv')
  }

  return (
    <section ref={section} className="card flex flex-col gap-3">
      <h2 className="text-lg">Sauvegarde</h2>
      <p className="flex items-center gap-2 text-sm text-muted">
        <span aria-hidden="true" className={`size-2.5 shrink-0 rounded-full ${stale ? 'bg-partielle' : 'bg-emerald'}`} />
        Dernier export : {settings.lastBackupAt ? frenchDateTime(settings.lastBackupAt) : 'jamais'}
        {stale ? ' (à refaire)' : ''}
      </p>
      {crypto.subtle && <Switch label="Chiffrer l’export avec un mot de passe" on={encrypted} onChange={setEncrypted} />}
      <label className="text-sm">
        Mot de passe (chiffrer, ou ouvrir un fichier chiffré)
        <input type="password" autoComplete="off" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <p className="text-xs text-muted">Mot de passe perdu : le fichier chiffré est irrécupérable.</p>
      <button type="button" className="btn" onClick={onExport}>
        <Download aria-hidden="true" className="size-4" /> Exporter (JSON)
      </button>
      <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
        <Upload aria-hidden="true" className="size-4" /> Importer (JSON)
      </button>
      <button type="button" className="btn text-sm text-muted" onClick={onCsv}>
        Exporter les journées (CSV)
      </button>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onImport} />
      <label className="btn cursor-pointer text-sm">
        Ajouter l’historique de « rappel »
        <input type="file" accept=".json,application/json" className="sr-only" onChange={onRappel} />
      </label>
      <p role="status" className="text-sm">
        {message}
      </p>
      <GithubSync confirmImport={confirmImport} seal={seal} unseal={unseal} />
    </section>
  )
}

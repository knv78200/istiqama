import { Download, Upload } from 'lucide-react'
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
import { saveSettings } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { localDate } from '../lib/date.ts'
import { download } from '../lib/download.ts'
import { label } from '../lib/labels.ts'
import { hashPin, newSalt } from '../lib/pin.ts'

const frenchDateTime = (local: string) => new Date(local).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })

export function Profil({ settings }: { settings: Settings }) {
  return (
    <div className="flex flex-col gap-4">
      <section className="card">
        <h2 className="mb-2 text-lg">Confidentialité</h2>
        <button
          type="button"
          role="switch"
          aria-checked={settings.discreet}
          onClick={() => saveSettings({ discreet: !settings.discreet })}
          className="flex min-h-11 w-full items-center justify-between gap-3"
        >
          Mode discret
          <span aria-hidden="true" className={`flex h-7 w-12 rounded-full p-1 ${settings.discreet ? 'justify-end bg-emerald' : 'bg-vide'}`}>
            <span className="size-5 rounded-full bg-ink" />
          </span>
        </button>
        <p className="mt-2 text-sm text-muted">
          Catégories suivies : {label('cat_a', settings.discreet)} · {label('cat_b', settings.discreet)}
        </p>
      </section>
      <RankShowcase />
      <PrayerSettings prefs={settings.prayer} />
      <ObjectiveSettings />
      <ReminderExport settings={settings} />
      <PinSection settings={settings} />
      <BackupSection settings={settings} />
      <Guide />
      <AdvancedSettings prayersRequired={settings.prayersRequired} />
    </div>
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
        Masque l’écran sans chiffrer les données. Code oublié : il faudra effacer les données du site, pensez à exporter.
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
    </section>
  )
}

function BackupSection({ settings }: { settings: Settings }) {
  const [message, setMessage] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const section = useRef<HTMLElement>(null)

  // Arrivée depuis le bandeau de « Aujourd'hui ».
  useEffect(() => {
    if (location.hash.endsWith('/sauvegarde')) section.current?.scrollIntoView()
  }, [])

  async function onExport() {
    setMessage('')
    try {
      download(`istiqama-${localDate()}.backup.json`, await exportBackupJSON(), 'application/json')
      await markBackupDone()
      setMessage('Fichier de sauvegarde créé.')
    } catch {
      setMessage('L’export a échoué.')
    }
  }

  const confirmImport = (exportedAt: string) =>
    confirm(`Remplacer TOUTES les données actuelles par la sauvegarde du ${frenchDateTime(exportedAt)} ? C’est définitif.`)

  async function onImport(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setMessage('')
    try {
      const done = await importBackupJSON(await file.text(), confirmImport)
      setMessage(done ? 'Sauvegarde importée.' : 'Import annulé.')
    } catch (e) {
      const known = e instanceof Error && e.message.startsWith('Sauvegarde refusée')
      setMessage(known ? e.message : 'L’import a échoué, vos données sont inchangées.')
    } finally {
      input.value = '' // permet de rechoisir le même fichier
    }
  }

  return (
    <section ref={section} className="card flex flex-col gap-3">
      <h2 className="text-lg">Sauvegarde</h2>
      <p className="text-sm text-muted">
        Dernier export : {settings.lastBackupAt ? frenchDateTime(settings.lastBackupAt) : 'jamais'}. Le fichier n’est pas chiffré.
      </p>
      <button type="button" className="btn" onClick={onExport}>
        <Download aria-hidden="true" className="size-4" /> Exporter (JSON)
      </button>
      <button type="button" className="btn" onClick={() => fileInput.current?.click()}>
        <Upload aria-hidden="true" className="size-4" /> Importer (JSON)
      </button>
      <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={onImport} />
      <p role="status" className="text-sm">
        {message}
      </p>
      <GithubSync confirmImport={confirmImport} />
    </section>
  )
}

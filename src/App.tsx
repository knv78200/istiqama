import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { Waves } from 'lucide-react'
import { SursautSheet } from './components/SursautSheet.tsx'
import { Toaster } from './components/Toaster.tsx'
import { setHaptics } from './lib/haptics.ts'
import { BottomNav, TABS, type TabId } from './components/BottomNav.tsx'
import { PatternBackdrop } from './components/PatternBackdrop.tsx'
import { useSettings } from './db/db.ts'
import { Calendar } from './pages/Calendar.tsx'
import { Hadiths } from './pages/Hadiths.tsx'
import { LockScreen } from './pages/LockScreen.tsx'
import { Profil } from './pages/Profil.tsx'
import { Today } from './pages/Today.tsx'

// Les graphiques pèsent lourd : chargés à la première visite, mis en cache pour le hors-ligne.
const Stats = lazy(() => import('./pages/Stats.tsx'))

// Délai avant reverrouillage : ouvrir le sélecteur de fichiers masque brièvement l'application.
const GRACE_MS = 30_000

// Onglet dans l'URL : le bouton retour du téléphone fonctionne.
const subscribe = (onChange: () => void) => {
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}
const currentTab = (): TabId => TABS.find((t) => location.hash.split('/')[0] === `#${t.id}`)?.id ?? 'aujourdhui'

export function App() {
  const settings = useSettings()
  const tab = useSyncExternalStore(subscribe, currentTab)
  const [locked, setLocked] = useState<boolean | null>(null)
  const [sursaut, setSursaut] = useState(false)
  useEffect(() => {
    setHaptics(settings?.vibrations !== false)
    document.documentElement.classList.toggle('calm', !!settings?.reducedMotion)
  }, [settings?.vibrations, settings?.reducedMotion])
  if (settings && locked === null) setLocked(!!settings.pinHash)

  const hasPin = !!settings?.pinHash
  useEffect(() => {
    if (!hasPin) return
    let hiddenAt = 0
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now()
      else if (hiddenAt && Date.now() - hiddenAt > GRACE_MS) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [hasPin])

  if (!settings || locked === null) return null
  const showLock = locked && hasPin

  return (
    <>
      <PatternBackdrop />
      {showLock && <LockScreen settings={settings} onUnlock={() => setLocked(false)} />}
      {/* Masqué plutôt que démonté : un import en cours survit au verrouillage. */}
      <div hidden={showLock}>
        <main className="mx-auto max-w-md px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+9rem)]">
          <div key={tab} className="page">
          <h1 className="mb-4 text-3xl">{TABS.find((t) => t.id === tab)!.label}</h1>
          {tab === 'aujourdhui' ? (
            <Today settings={settings} />
          ) : tab === 'calendrier' ? (
            <Calendar settings={settings} />
          ) : tab === 'hadiths' ? (
            <Hadiths settings={settings} />
          ) : tab === 'profil' ? (
            <Profil settings={settings} />
          ) : (
            <Suspense fallback={<p className="text-muted">Chargement…</p>}>
              <Stats settings={settings} />
            </Suspense>
          )}
          </div>
        </main>
        {/* Aligné sur la colonne centrale, au-dessus des onglets. */}
        <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.75rem)] z-20 mx-auto flex max-w-md justify-end px-4">
          <button type="button" onClick={() => setSursaut(true)} className="btn pointer-events-auto min-h-12 rounded-full border-transparent bg-emerald px-5 text-bg shadow-lg shadow-black/40">
            <Waves aria-hidden="true" className="size-5" /> Sursaut
          </button>
        </div>
        <BottomNav active={tab} />
        <Toaster />
        {sursaut && <SursautSheet onClose={() => setSursaut(false)} />}
      </div>
    </>
  )
}

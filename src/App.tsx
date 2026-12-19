import { lazy, Suspense, useEffect, useState, useSyncExternalStore } from 'react'
import { Urgence } from './components/Urgence.tsx'
import { Toaster } from './components/Toaster.tsx'
import { setHaptics } from './lib/haptics.ts'
import { label, setCategoryNames } from './lib/labels.ts'
import { Onboarding } from './components/Onboarding.tsx'
import { BottomNav, TABS, type TabId } from './components/BottomNav.tsx'
import { useSettings } from './db/db.ts'
import { LockScreen } from './pages/LockScreen.tsx'
import { Plan } from './pages/Plan.tsx'
import { Profil } from './pages/Profil.tsx'
import { Progress } from './pages/Progress.tsx'
import { Today } from './pages/Today.tsx'

// Délai avant reverrouillage ; 30 s par défaut car ouvrir le sélecteur de fichiers masque l'application.
const LOCK_AFTER = { now: 0, '1': 60_000, '5': 300_000, never: Infinity }

// Onglet dans l'URL : le bouton retour du téléphone fonctionne.
const subscribe = (onChange: () => void) => {
  addEventListener('hashchange', onChange)
  return () => removeEventListener('hashchange', onChange)
}
// Le recueil pèse : chargé à la première visite, mis en cache pour le hors-ligne.
const Hadiths = lazy(() => import('./pages/Hadiths.tsx').then((m) => ({ default: m.Hadiths })))

// Les anciennes adresses restent valables.
const ALIASES: Record<string, TabId> = { '#calendrier': 'progres', '#stats': 'progres' }
const currentTab = (): TabId => {
  const root = location.hash.split('/')[0]
  return ALIASES[root] ?? TABS.find((t) => root === `#${t.id}`)?.id ?? 'aujourdhui'
}
const subPage = () => location.hash

export function App() {
  const settings = useSettings()
  const tab = useSyncExternalStore(subscribe, currentTab)
  // Les sous-pages (#progres/stats) redessinent aussi.
  useSyncExternalStore(subscribe, subPage)
  const [locked, setLocked] = useState<boolean | null>(null)
  const [urge, setUrge] = useState(false)
  useEffect(() => {
    setHaptics(settings?.vibrations !== false)
    document.documentElement.classList.toggle('calm', !!settings?.reducedMotion)
  }, [settings?.vibrations, settings?.reducedMotion])
  if (settings && locked === null) setLocked(!!settings.pinHash)

  const hasPin = !!settings?.pinHash
  const grace = settings?.autoLock ? LOCK_AFTER[settings.autoLock] : 30_000
  // Avant le rendu des enfants : ils lisent les libellés en s'affichant.
  setCategoryNames(settings?.categoryNames)
  useEffect(() => {
    if (!hasPin || grace === Infinity) return
    let hiddenAt = 0
    // Inactivité : seulement pour les délais choisis en minutes.
    let idle: ReturnType<typeof setTimeout> | undefined
    const rearm = () => {
      clearTimeout(idle)
      if (grace >= 60_000) idle = setTimeout(() => setLocked(true), grace)
    }
    rearm()
    addEventListener('pointerdown', rearm)
    addEventListener('keydown', rearm)
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now()
        if (grace === 0) setLocked(true)
      } else if (hiddenAt && Date.now() - hiddenAt > grace) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      clearTimeout(idle)
      removeEventListener('pointerdown', rearm)
      removeEventListener('keydown', rearm)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [hasPin, grace])

  if (!settings || locked === null) return null
  const showLock = locked && hasPin

  return (
    <>
      {showLock && <LockScreen settings={settings} onUnlock={() => setLocked(false)} />}
      {/* Masqué plutôt que démonté : un import en cours survit au verrouillage. */}
      <div hidden={showLock}>
        <main className="mx-auto max-w-md px-4 pt-[calc(env(safe-area-inset-top)+1.5rem)] pb-[calc(env(safe-area-inset-bottom)+10rem)]">
          <div key={tab} className="page">
          {tab !== 'aujourdhui' && <h1 className="mb-4 text-3xl">{TABS.find((t) => t.id === tab)!.label}</h1>}
          {tab === 'aujourdhui' ? (
            <Today settings={settings} />
          ) : tab === 'plan' ? (
            <Plan settings={settings} />
          ) : tab === 'progres' ? (
            <Progress settings={settings} />
          ) : tab === 'hadiths' ? (
            <Suspense fallback={<p className="text-muted">Chargement…</p>}>
              <Hadiths settings={settings} />
            </Suspense>
          ) : (
            <Profil settings={settings} />
          )}
          </div>
        </main>
        {/* Toujours sous le pouce, au-dessus des onglets. */}
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-20 mx-auto max-w-md px-4">
          <button type="button" onClick={() => setUrge(true)} className="min-h-13 w-full rounded-[18px] bg-linear-to-br from-[#e5534b] to-[#b3261e] text-lg font-extrabold text-white shadow-lg shadow-[#b3261e]/40 transition active:scale-[0.97]">
            🆘 {label('sos', settings.discreet)}
          </button>
        </div>
        <BottomNav active={tab} />
        <Toaster />
        {urge && <Urgence discreet={settings.discreet} onClose={() => setUrge(false)} />}
        {!showLock && !settings.welcomed && <Onboarding discreet={settings.discreet} />}
      </div>
    </>
  )
}

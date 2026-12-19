import { useEffect, useState, type ReactNode } from 'react'
import { saveSettings } from '../db/db.ts'
import type { Settings } from '../db/schema.ts'
import { label } from '../lib/labels.ts'

/** Code Temps d'écran affiché 60 s puis oublié : il n'est enregistré nulle part. */
function CodeGenerator() {
  const [code, setCode] = useState<string>()
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (!left) return
    const timer = setTimeout(() => {
      setLeft(left - 1)
      if (left === 1) setCode('')
    }, 1000)
    return () => clearTimeout(timer)
  }, [left])
  return (
    <>
      <button
        type="button"
        className="btn btn-gold w-full"
        onClick={() => {
          setCode(String(crypto.getRandomValues(new Uint32Array(1))[0] % 10000).padStart(4, '0'))
          setLeft(60)
        }}
      >
        Afficher un code (60 s)
      </button>
      {code && (
        <p className="text-center">
          <span className="block text-6xl font-extrabold tracking-[0.25em]">{code}</span>
          <span className="text-muted">s’efface dans {left} s</span>
        </p>
      )}
      {code === '' && <p className="text-center text-muted">Code effacé.</p>}
    </>
  )
}

export function Protection({ settings }: { settings: Settings }) {
  const done = settings.protection ?? []
  const steps: [id: string, title: string, body: ReactNode][] = [
    ['apps', label('trap', settings.discreet), <p>Supprimez les applications et les navigateurs non filtrés. Gardez Safari : il sera filtré.</p>],
    [
      'code',
      'Créer le code Temps d’écran',
      <>
        <ol>
          <li>Ouvrez Réglages → Temps d’écran → Utiliser un code Temps d’écran, puis revenez ici.</li>
          <li>Touchez le bouton ci-dessous. Un code à 4 chiffres apparaît 60 secondes, puis disparaît pour toujours.</li>
          <li>Retournez dans Réglages et tapez-le deux fois. Ne l’écrivez pas, ne le photographiez pas.</li>
          <li>Si iOS propose de lier votre identifiant Apple pour récupérer le code, passez cette étape si possible.</li>
        </ol>
        <CodeGenerator />
      </>,
    ],
    [
      'install',
      'Bloquer l’installation d’applications',
      <p>Temps d’écran → Restrictions relatives au contenu et à la confidentialité → activer. Puis Achats dans l’iTunes Store et l’App Store → Installation d’apps : Ne pas autoriser.</p>,
    ],
    [
      'web',
      'Filtrer les sites dans Safari',
      <>
        <p>Même menu → Restrictions de contenu → Contenu web → Limiter les sites web pour adultes.</p>
        <p>Dans « Ne jamais autoriser », ajoutez : x.com, twitter.com, reddit.com.</p>
        <p>En bas du menu : Modifications du code et Modifications du compte → Ne pas autoriser.</p>
      </>,
    ],
    [
      'dns',
      'Filtre NextDNS (téléphone et ordinateur)',
      <ol>
        <li>Créez un compte gratuit sur nextdns.io.</li>
        <li>Contrôle parental : Recherche sécurisée, Mode restreint YouTube, blocage de la catégorie adulte.</li>
        <li>Liste de refus : x.com, twitter.com, reddit.com, redd.it, opera.com.</li>
        <li>iPhone, dans Safari : apple.nextdns.io → votre identifiant → télécharger le profil → Réglages → Profil téléchargé → Installer.</li>
        <li>PC : Paramètres → Réseau → DNS manuel avec les adresses NextDNS (ou 1.1.1.3 et 1.0.0.3). Dans Chrome ou Edge, désactivez « DNS sécurisé ».</li>
      </ol>,
    ],
    ['nuit', 'Le téléphone dort hors de la chambre', <p>Chaque soir, il charge dans une autre pièce. Un petit réveil remplace l’alarme.</p>],
  ]
  const toggle = (id: string, on: boolean) => void saveSettings({ protection: on ? [...done, id] : done.filter((x) => x !== id) })

  return (
    <section aria-label={label('protection', settings.discreet)}>
      <h2 className="section-title">
        {label('protection', settings.discreet)}
        <span>
          {done.length}/{steps.length}
        </span>
      </h2>
      <p className="px-1 pb-2 text-sm text-muted">Ce n’est pas un mur, c’est de la friction : quelques minutes de difficulté suffisent souvent.</p>
      <div className="card flex flex-col divide-y divide-line py-1">
        {steps.map(([id, title, body], i) => (
          <details key={id}>
            <summary className="flex min-h-12 cursor-pointer items-center gap-3 font-semibold">
              <span className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm ${done.includes(id) ? 'bg-reussie text-bg' : 'bg-surface2'}`}>{done.includes(id) ? '✓' : i + 1}</span>
              {title}
            </summary>
            <div className="flex flex-col gap-2 pb-3 pl-11 text-sm [&_ol]:list-inside [&_ol]:list-decimal">
              {body}
              <label className="flex min-h-11 items-center gap-3 font-semibold">
                <input type="checkbox" checked={done.includes(id)} onChange={(e) => toggle(id, e.target.checked)} className="size-6 accent-emerald" />
                C’est fait
              </label>
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}

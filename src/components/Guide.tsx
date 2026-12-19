import type { ReactNode } from 'react'
import { rankThreshold, XP } from '../engine/progression.ts'

const Chapter = ({ title, children }: { title: string; children: ReactNode }) => (
  <details className="rounded-xl border border-line px-3">
    <summary className="min-h-11 content-center">{title}</summary>
    <div className="flex flex-col gap-2 pb-3 text-sm text-muted [&_ol]:list-inside [&_ol]:list-decimal [&_ul]:list-inside [&_ul]:list-disc [&_code]:break-all [&_code]:text-ink">
      {children}
    </div>
  </details>
)

export function Guide() {
  return (
    <details className="card">
      <summary className="min-h-11 content-center font-serif text-lg">Guide</summary>
      <div className="mt-3 flex flex-col gap-2">
        <Chapter title="Installer sur le téléphone">
          <p>L’application doit être servie en HTTPS.</p>
          <ul>
            <li>iPhone : ouvrez l’adresse dans Safari, puis Partager et « Sur l’écran d’accueil ».</li>
            <li>Android : ouvrez l’adresse dans Chrome, menu ⋮, puis « Installer l’application ».</li>
          </ul>
          <p>Sur iPhone, l’icône installée ne partage pas les données de Safari : installez avant de commencer à saisir.</p>
          <p>Après un premier chargement, tout fonctionne hors-ligne, sauf la synchronisation GitHub.</p>
        </Chapter>
        <Chapter title="Sauvegarder et récupérer">
          <ul>
            <li>Vos données n’existent que sur cet appareil. Exportez au moins une fois par semaine.</li>
            <li>Cochez « Chiffrer l’export » pour protéger le fichier par mot de passe (8 caractères au moins).</li>
            <li>Restaurer un fichier chiffré : saisissez le mot de passe, puis « Importer ». Sans lui, le fichier est perdu.</li>
            <li>Importer remplace toutes les données, après confirmation.</li>
            <li>Le code PIN et le token GitHub ne sont jamais dans la sauvegarde.</li>
            <li>Effacer les données du navigateur efface tout, y compris le code.</li>
          </ul>
          <p>
            Sync GitHub : créez un dépôt privé réservé aux sauvegardes, puis un token « fine-grained » (Settings, Developer settings) limité à ce
            seul dépôt, avec la permission « Contents : Read and write ».
          </p>
        </Chapter>
        <Chapter title="Importer de vrais hadiths">
          <p>Sur l’ordinateur qui contient le code, avec un fichier JSON tiré d’un recueil français vérifié :</p>
          <ol>
            <li>
              <code>npm run import:hadiths -- recueil.json --retirer-placeholders</code>
            </li>
            <li>
              <code>node scripts/clean-hadiths.mjs</code>
            </li>
            <li>
              <code>npm run validate:hadiths</code>
            </li>
            <li>
              <code>npm run build</code>, puis redéployez.
            </li>
          </ol>
          <p>Le format exact est dans PROJECT.md. Les scripts contrôlent la forme, pas l’authenticité : relisez chaque texte à la source.</p>
          <p>Ne changez pas les identifiants : vos favoris et vos notes y sont rattachés.</p>
        </Chapter>
        <Chapter title="Moteur et score XP">
          <ul>
            <li>
              Prière à la mosquée {XP.prayer.mosquee}, maison {XP.prayer.maison}, retard {XP.prayer.retard}.
            </li>
            <li>
              Socle {XP.socle}, progressif {XP.progressif}, bouclier {XP.bouclier}, envie surmontée {XP.urgeWin}, repentir {XP.repentance}, journée
              réussie +{XP.greenDay}.
            </li>
            <li>Jour d’écart : {XP.incidentDayCap} XP au plus. Le rang acquis ne redescend jamais.</li>
            <li>Un bouclier tous les 7 jours sans écart (2 au plus). Le dixième rang demande {rankThreshold(10)} XP.</li>
            <li>Les propositions portent sur les 14 derniers jours et ne s’appliquent que si vous les acceptez.</li>
          </ul>
        </Chapter>
        <Chapter title="Passer à un dépôt privé">
          <ol>
            <li>Sur GitHub : Settings, puis Change visibility, « Private ». Le site GitHub Pages gratuit s’arrête alors.</li>
            <li>Sur Cloudflare Pages ou Vercel, importez le dépôt.</li>
            <li>
              Ajoutez la variable <code>VITE_BASE_PATH</code> avec la valeur <code>/</code>.
            </li>
            <li>Exportez vos données sur l’ancienne adresse, puis importez-les sur la nouvelle : chaque adresse a son propre stockage.</li>
          </ol>
        </Chapter>
        <Chapter title="Héberger gratuitement">
          <ol>
            <li>Envoyez le code dans un dépôt GitHub privé, distinct de celui des sauvegardes.</li>
            <li>Sur Cloudflare Pages ou Vercel, importez ce dépôt.</li>
            <li>
              Commande de build <code>npm run build</code>, dossier de sortie <code>dist</code>, Node 22 ou plus récent.
            </li>
            <li>Ouvrez l’adresse fournie sur le téléphone et installez.</li>
          </ol>
          <p>
            Un dépôt privé ne rend pas le site privé : toute personne ayant l’adresse peut ouvrir une application vide. Vos données, elles, restent
            sur votre appareil.
          </p>
        </Chapter>
      </div>
    </details>
  )
}

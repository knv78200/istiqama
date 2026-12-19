# Istiqama — projet (version 3.0)

## Architecture
React + TypeScript + Vite, Tailwind CSS 4 (tokens clair et sombre dans `src/index.css`, police du téléphone), Lucide, Dexie, adhan, Recharts (chargé avec Stats), vite-plugin-pwa (hors-ligne).

```
src/
  App.tsx          coquille, onglets (#hash), bouton d’urgence, verrouillage
  components/      NextPrayer, Prayers, DayGoals, DayState, FastCard, Quote, Help, DhikrList
                   Urgence, Tawba, Breathing, IncidentSheet, IncidentForm, Protection, Onboarding
                   Objectives, ObjectiveForm, DaySheet, RankCard, GithubSync, ReminderExport, Guide…
  pages/           Today, Plan, Progress (Calendar + Stats), Hadiths, Profil, LockScreen
  engine/          prayers (mosquée ou calcul), plan (phases et paliers), dayStatus, progression,
                   adaptive (reprise douce), analytics, weeklyReport, tests
  db/              schema (source unique), db, actions, snapshot, usePlan, rappel (import), backup…
  lib/             date, daily (texte du jour, coucher), rappel (lecture de l’export), ics, hijri…
  data/            hadiths.json, content.ts (textes repris de « rappel »), horaires.json (mosquée)
scripts/           validate-hadiths, fetch-hadiths, import-hadiths, clean-hadiths, horaires, icones…
```

## Schéma (base `istiqama`, version 1 ; détail dans `src/db/schema.ts`)
| Table | Clé | Champs |
|---|---|---|
| settings | id = "app" | discreet, pinHash?, pinSalt?, lastBackupAt?, prayer?, favorites?, reminders?, extraReminders?, planStart?, phaseFloor?, riskTime?, bedtime?, bedtimeGoal?, protection?, welcomed?… |
| dayLogs | date "YYYY-MM-DD" | note?, coran?, istighfar?, salawat?, rawatib?, tasbih?, am?, pm?, fast?, light? (`status` hérité, plus écrit) |
| prayerLogs | [date+prayer] | status : mosquee / maison / retard / manquee (non renseignée = pas de ligne) |
| objectives | ++id | title, group : socle / progressif / bouclier, target? (compteur), targetSince?, until? (durée limitée), active, createdOn |
| objectiveLogs | [date+objectiveId] | done, count? |
| incidents | ++id | date, time "HH:MM", category : cat_a / cat_b, triggers[], note?, repented? |
| urgeWins | ++id | date, time, note? |
| progressState | id = "me" | xp, level, shields |
| hadiths | id | inutilisée (les hadiths sont dans `src/data/hadiths.json`) |
| hadithNotes | ++id | hadithId, date, text (une note par hadith) |

Les saisies quotidiennes (dayLogs à urgeWins) ont un champ `isDemo?`.

`progressState` ne sert qu'à mémoriser le rang acquis (xp et boucliers y sont informatifs).

## Décisions
- Date du jour = fuseau de l'appareil (Europe/Paris en France). Horodatages en heure locale.
- Deux catégories, « Regard / images » et « Acte » (« Écart A » et « Écart B » en mode discret), renommables dans Profil.
- PIN : SHA-256 salé. Verrou d'écran seulement, pas de chiffrement. Reverrouillage au lancement, puis selon le réglage (30 s par défaut).
- Sauvegarde : `{ app, schemaVersion: 8, exportedAt, data }` (les fichiers v1 à v7 restent lisibles), chiffrement facultatif (AES-GCM 256, PBKDF2-SHA-256). Le PIN n'est jamais exporté ; l'import garde le PIN et la date de dernier export de l'appareil.
- Import : validation complète, confirmation, puis remplacement en une seule transaction.
- Horaires : calendrier de la mosquée Othmane (Mantes-la-Jolie) avec iqama et Jumua à 14:00, repris de Mawaqit ; calcul UOIF ou MWL au choix. Pas de mise à jour automatique : Mawaqit chiffre ses données contre la lecture automatisée. Remplacer le calendrier : `node scripts/horaires.mjs fichier.json [année]`.
- Un objectif n'est jamais supprimé, seulement masqué (l'historique reste lisible). Trois objectifs sont créés si la table est vide.
- Écart daté de la veille si l'heure saisie est dans le futur. 
- Statut du jour **déduit, jamais stocké** : `ecart` si un incident ; `vide` sans saisie ; depuis `planStart`, `reussie` (« Tenue ») = 5 prières à l'heure, 2 pages, adhkar du matin et du soir, socles personnels ; sinon `partielle`. Les jours d'avant gardent l'ancienne règle.
- La journée change à minuit (clé de date locale) ; pas de clôture manuelle, les jours passés restent modifiables.
- Démo : 21 jours avant aujourd'hui, seulement sur les dates sans saisie. La purge retire les lignes `isDemo` ; une ligne fictive réécrite par l'utilisateur devient réelle. La démo ne déclenche pas le bandeau de sauvegarde.
- Bandeau de sauvegarde : dès qu'il y a une saisie et aucun export depuis plus de 7 jours (ou jamais).
- Le verrou est une `<dialog>` modale pour passer au-dessus d'une feuille restée ouverte.

## Progression (constantes dans `engine/progression.ts`)
- XP **recalculée** depuis tout l'historique ; rang = plus haut jamais atteint sur les données réelles (la démo n'est pas mémorisée). Seuil du rang n : 500 × (n − 1)².
- Barème : mosquée 30, maison 20, retard 10 ; socle 20, palier 10, bouclier 15, adhkar 10, jeûne 15, compteur 5 + 5 par centaine ; envie surmontée 50 (3 par jour) ; Repentir 15 ; journée tenue +40, réussie +20 de plus.
- Bouclier : 1 tous les 7 jours propres terminés (max 2). Un écart en consomme un ; sans bouclier, le multiplicateur (+0,1 par semaine propre, max x1,5) revient à x1. Jour d'écart plafonné à 80 XP. Une journée vide ne compte ni ne casse.

## Plan (`engine/plan.ts`)
Seuils propres à l'application, pas des obligations religieuses.
- Phases (mosquée) : Fajr + Icha, puis + Maghrib, puis les cinq. Passage après 20 jours réussis sur les 30 derniers ; une phase acquise ne se perd pas.
- Paliers (départ, pas, maximum) : Coran 2, +1, 20 pages ; Istighfar 100, +50, 500 ; Prière sur le Prophète ﷺ 10, +10, 100 ; Rawatib 2, +2, 12 rak'at.
- Chaque semaine : objectif atteint ≥ 5 jours sur 7, il monte (2 montées au plus par semaine) ; ≤ 2 jours, il redescend.
- Journée « réussie » (dorée) : tenue, tous les paliers, prières de la phase à la mosquée.
- Jour allégé (4 par mois au plus) : seul le minimum compte, les paliers ne baissent pas.
- Tout est rejoué depuis l'historique à partir de `planStart` : corriger un jour passé recalcule la suite.
- Reprise douce (`engine/adaptive.ts`) : cibles des objectifs personnels abaissées après un écart. Les propositions de la v2 ont été retirées.

## Hadiths

**Règle absolue : aucun texte rédigé ou complété de mémoire** (ni par une personne pressée, ni par une IA). Chaque texte vient d'un recueil français vérifiable. Le corpus livré vient de www.hadithdujour.com (non recoupé avec les recueils).

Le recueil compte 862 hadiths, tous attribués par le site à Boukhari ou Mouslim. Pour en récupérer de nouveaux :
```
node scripts/fetch-hadiths.mjs <dossier-cache> nouveaux.json
npm run import:hadiths -- nouveaux.json
node scripts/clean-hadiths.mjs
```
Sont écartés : autres recueils, références mêlées, catégorie des hadiths faibles, séries en plusieurs parties, articles et dossiers. Les thèmes et la pertinence des nouvelles entrées sont déduits de mots-clés.

### Format attendu (tableau JSON, UTF-8 ; tous les champs obligatoires, aucun autre)
```json
[
  {
    "id": "nawawi-01",
    "recueil": "40 an-Nawawi",
    "reference": "<numéro exact et édition>",
    "chapitre": "<titre du chapitre>",
    "titre_court": "<titre court>",
    "texte_fr": "<texte copié de la source vérifiée>",
    "categorie_principale": "<thème>",
    "tags": ["<mot-clé>"],
    "mood": "constance",
    "short_for_urge": false,
    "a_verifier": false
  }
]
```
- `recueil` : `Bukhari`, `Muslim`, `40 an-Nawawi` ou `Riyad as-Salihin`.
- `mood` : `consolation`, `repentir`, `espoir`, `lutte`, `priere_groupe` ou `constance`.
- `id` : unique et **stable** (les favoris et les notes y sont rattachés).
- `a_verifier: true` tant que le texte n'a pas été relu contre la source.

### Importer (Node ≥ 22.18)
```
npm run import:hadiths -- chemin/vers/recueil.json --retirer-placeholders
npm run validate:hadiths
npm test
npm run build
```
Après un import : `node scripts/clean-hadiths.mjs` (typographie). Champs facultatifs : `source_url` (https), `pertinence` (soutien, exhortation, etiquette_fiqh). Favoris et notes, rattachés à l’`id`, sont conservés.
Même `id` : remplacé ; nouvel `id` : ajouté. Rien n'est écrit si un problème est détecté (le fichier externe et le résultat fusionné sont contrôlés). Ensuite, redéployer.

### Dans l'application
Dès qu'un texte vérifié existe, le hadith du jour et le rappel n'utilisent plus que les vérifiés. Rappel : `short_for_urge`, sinon thèmes lutte / espoir / repentir. L'onglet affiche tout, avec la mention « À vérifier ».

## Stats, rappels, sync
- Stats : « sans écart » = part des jours renseignés ; les jours vides ne comptent pas. Séries calculées sur tout l'historique. Comparaisons d'habitudes hors jour en cours, signalées sous 7 jours par groupe.
- Bilan Markdown : ni note, ni titre d'objectif, ni lieu, catégories nommées A / B.
- `.ics` : 7 ou 30 jours, heures locales flottantes (seul `DTSTAMP` est en UTC, imposé par la norme). Prières choisies, plus adhkar, heure à risque et coucher, aux titres neutres.
- GitHub : manuel, config dans `localStorage` (jamais dans les sauvegardes), envoi refusé si le dépôt n'est pas privé, données chiffrées seulement si la case est cochée.
- CSP (build seulement) : aucune connexion hors de l'application et d'`api.github.com`.

## Déploiement
Actuel : GitHub Pages, dépôt public `knv78200/istiqama`, https://knv78200.github.io/istiqama/ (déploiement à chaque `git push`).

Passage en privé (exporter les données avant : la nouvelle adresse a son propre stockage) :
1. Dépôt GitHub **privé** pour le code (distinct du dépôt de sauvegardes).
2. Cloudflare Pages ou Vercel : build `npm run build`, sortie `dist`, Node ≥ 22, variables `VITE_BASE_PATH=/` et `TZ=Europe/Paris`.
3. Ouvrir l'URL HTTPS sur le téléphone, installer, puis saisir (sur iPhone, l'app installée ne partage pas les données de Safari).
4. Le site est public à qui connaît l'URL (application vide) ; Cloudflare Access peut le restreindre.

## Reste à faire / limites
- Hadiths repris de www.hadithdujour.com, non recoupés avec les recueils ; reproduction admise si non commerciale, sans modification et avec la source.
- Duha et Witr : activables dans Préférences (les Rawatib sont devenus un palier).
- Non testé sur un vrai téléphone : installation, vibration, téléchargements (.json, .ics) en mode installé iOS, presse-papiers.
- Sync GitHub testée avec une API simulée, jamais avec un vrai dépôt.
- Import de l’historique « rappel » : testé sur un fichier d’exemple, pas sur un vrai export.
- Horaires figés sur le calendrier 2026 de la mosquée : à vérifier début 2027.
- `npm audit` : alertes modérées dans les outils de build, absentes de l'application livrée.

## Journal
- 2026-12-19 — Recueil porté de 51 à 862 hadiths (Boukhari et Mouslim, repris de hadithdujour.com).
- 2026-12-19 — **Version 3.0**, inspirée de « rappel » : horaires de la mosquée, plan en 3 phases et paliers, jour allégé, style clair/sombre, onglets Mon plan et Progrès, protection du téléphone, parcours d’urgence et repentir, jeûne, import « rappel », rappels agenda.
- 2026-12-19 — **Version 2.0** (lot 6) : accordéons résumés, catégories renommables, verrouillage réglable, export chiffré et CSV, test de connexion GitHub, préférences, état de l’application, `VITE_BASE_PATH`, nouvelle icône.
- v2 lot 5 : Stats par prière, habitudes, top déclencheurs, fenêtres sensibles détaillées, comparaison à la période précédente. Créneau Midi : 12–14 h.
- v2 lot 4 : corpus nettoyé (`node scripts/clean-hadiths.mjs`, idempotent, classement dans `scripts/classement.mjs`) : 51 hadiths, 14 d’étiquette/fiqh masqués par défaut. 3 entrées retirées, attribuées à tort à Bukhari (Bayhaqi, Al-Adab al-Mufrad, Tarikh).
- v2 lot 3 : calendrier avec deux repères, 4 vues, mois hégiriens, aperçu du jour, envies surmontées modifiables.
- v2 lot 2 : « Aujourd’hui » refait (prière en cours, Qada, date hégirienne, pages de Coran, clôture de journée). Rangs : 0, 200, 600, 1300, 2500, 4500, 7500, 12000, 18000, 26000 XP. Le Coran devient un compteur de pages (`unit`), valeur XP inchangée.
- v2 lot 1 : Sursaut flottant, annulation 5 s, contraste, barres de défilement, `utils/formatFr`. Schéma de sauvegarde 7 (champs facultatifs, index inchangés).
- 2026-12-19 — Hadiths importés de www.hadithdujour.com (mentions légales : reproduction permise sans profit, sans modification, source citée). Uniquement Boukhari/Mouslim selon la référence du site ; non recoupés avec les recueils.
- 2026-12-19 — Étape 1 terminée : socle PWA, design system, stockage, navigation, mode discret, PIN, export/import.
  Vérifié : 5 tests, build, aperçu 375 px et parcours Profil dans le navigateur intégré (dont rechargement hors-ligne).
  Non vérifié : installation et téléchargement de fichier sur un vrai téléphone (iOS / Android).
- 2026-12-19 — Étape 2 terminée : écran « Aujourd'hui » (prochaine prière, 5 prières, objectifs et Tasbih, écarts, Sursaut, bandeau) et réglages dans Profil.
  Vérifié : 8 tests, build, parcours à 375 px dans le navigateur intégré (dont passage de minuit et verrou pendant un Sursaut).
  Non vérifié : vibration, clavier et sélecteur d'heure sur un vrai téléphone (iOS ne vibre pas).
- 2026-12-19 — Étape 3 terminée : calendrier mensuel, fiche jour, moteur d'état, données de démo (Profil > Avancé).
  Vérifié : 10 tests, build, parcours à 375 px (démo, fiche jour en mode discret, édition rétroactive, purge).
  Non vérifié : fluidité et clavier sur un vrai téléphone. Pas d'ajout rétroactif d'écart depuis la fiche (seulement modifier / supprimer).
- 2026-12-19 — Étape 4 terminée : rangs, boucliers, propositions, reprise douce. Tests passés sous Vitest.
  Vérifié : 19 tests, build, parcours à 375 px (démo, accepter / ajuster / ignorer, Repentir, reprise douce, vitrine).
  Non vérifié : confort sur un vrai téléphone ; l'équilibre du barème reste à éprouver à l'usage.
- 2026-12-19 — Étape 5 terminée : onglet Hadiths, hadith du jour, rappel du Sursaut, scripts de validation et d'import.
  Vérifié : 24 tests, `validate:hadiths`, build, import essayé sur une copie, parcours à 375 px.
  Non vérifié : tenue avec un grand recueil (milliers d'entrées embarquées dans le JS). **Aucun vrai hadith n'est encore présent.**
- 2026-12-19 — Étape 6 terminée, **version 1.0** : Stats, rappels .ics, sync GitHub, guide intégré.
  Audit : 30 tests, build, 375 px sans débordement (5 onglets et feuilles), mode discret sans libellé sensible, rechargement hors-ligne, purge de la démo (0 ligne restante).

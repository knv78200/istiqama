# Istiqama — projet (version 2.0)

## Architecture
React + TypeScript + Vite, Tailwind CSS 4 (tokens dans `src/index.css`), Lucide, Dexie, adhan, Recharts (chargé avec Stats), vite-plugin-pwa (hors-ligne). Polices Lora et Plus Jakarta Sans embarquées (@fontsource).

```
src/
  App.tsx          coquille, onglets (#hash), verrouillage
  components/      BottomNav, PinPad, PatternBackdrop, Sheet (<dialog>)
                   NextPrayer, Prayers, Objectives, IncidentSheet, SursautSheet, BackupBanner
                   PrayerSettings, ObjectiveSettings, AdvancedSettings
                   DaySheet, IncidentForm (saisie et édition d’un écart)
                   RankCard, RankShowcase, Ornament, Proposals
                   HadithCard, DailyHadith, Reminder
                   ReminderExport, GithubSync, Guide
                   Toaster, DayClose, ObjectiveForm, Preferences, AppStatus, Summary, Switch
  pages/           Today, Calendar, Hadiths, Stats, Profil, LockScreen
  engine/          prayers (adhan, hors-ligne), dayStatus (état d’un jour, résumé),
                   progression (XP, rangs, boucliers), adaptive (propositions),
                   analytics, weeklyReport, tests
  db/              schema (source unique), db, actions (écritures), snapshot (lecture par plage), progress (rang mémorisé), demo, validate, backup, storage.test
  lib/             date, clock, haptics, toast, hijri, groups, pin, labels, hadiths, ics, github,
                   crypto (+ test), csv, pwa, download
  utils/           formatFr (pluriels, nombres, pourcentages)
  types/           hadith (schéma strict)
  data/            hadiths.json
scripts/           validate-hadiths, import-hadiths, clean-hadiths, classement, report, icones (icône)
```

## Schéma (base `istiqama`, version 1 ; détail dans `src/db/schema.ts`)
| Table | Clé | Champs |
|---|---|---|
| settings | id = "app" | discreet, pinHash?, pinSalt?, lastBackupAt?, prayer? (method, latitude, longitude, place, adjustments), prayersRequired?, dismissed? (propositions ignorées), favorites? (ids de hadiths), reminders? (minutes avant, par prière) |
| dayLogs | date "YYYY-MM-DD" | note? (`status` hérité, plus écrit) |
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
- Sauvegarde : `{ app, schemaVersion: 7, exportedAt, data }` (les fichiers v1 à v6 restent lisibles), chiffrement facultatif (AES-GCM 256, PBKDF2-SHA-256). Le PIN n'est jamais exporté ; l'import garde le PIN et la date de dernier export de l'appareil.
- Import : validation complète, confirmation, puis remplacement en une seule transaction.
- Horaires : UOIF 12°/12° par défaut, MWL au choix, Mantes-la-Jolie, ajustements de ±60 min, latitude limitée à ±65°. Affichés dans le fuseau de l'appareil. Pas de géocodage : le nom du lieu est un simple libellé.
- Un objectif n'est jamais supprimé, seulement masqué (l'historique reste lisible). Trois objectifs sont créés si la table est vide.
- Écart daté de la veille si l'heure saisie est dans le futur. 
- Statut du jour **déduit, jamais stocké** (`getDayStatus(date, snapshot)`, à réutiliser dans Stats) : `ecart` si un incident ; `vide` sans aucune saisie (prière, objectif coché ou compté, envie surmontée, note) ; `reussie` si au moins `prayersRequired` prières non manquées (5 par défaut) et tous les « Socles » visibles créés à cette date sont validés ; sinon `partielle`. Changer les objectifs ou le seuil recalcule le passé.
- La journée change à minuit (clé de date locale) ; pas de clôture manuelle, les jours passés restent modifiables.
- Démo : 21 jours avant aujourd'hui, seulement sur les dates sans saisie. La purge retire les lignes `isDemo` ; une ligne fictive réécrite par l'utilisateur devient réelle. La démo ne déclenche pas le bandeau de sauvegarde.
- Bandeau de sauvegarde : dès qu'il y a une saisie et aucun export depuis plus de 7 jours (ou jamais).
- Le verrou est une `<dialog>` modale pour passer au-dessus d'une feuille restée ouverte.

## Progression (constantes dans `engine/progression.ts`)
- XP **recalculée** depuis tout l'historique ; rang = plus haut jamais atteint sur les données réelles (la démo n'est pas mémorisée). Seuil du rang n : 500 × (n − 1)².
- Barème : mosquée 30, maison 20, retard 10 ; socle 20, progressif 10, bouclier 15, compteur 5 + 5 par centaine ; envie surmontée 50 (3 par jour) ; Repentir 15 ; journée réussie +40.
- Bouclier : 1 tous les 7 jours propres terminés (max 2). Un écart en consomme un ; sans bouclier, le multiplicateur (+0,1 par semaine propre, max x1,5) revient à x1. Jour d'écart plafonné à 80 XP. Une journée vide ne compte ni ne casse.

## Propositions (`engine/adaptive.ts`, 14 jours, sans réseau)
- Istighfar 100 / 300 / 500 / 1000 : 5 derniers jours renseignés depuis le dernier changement ; ≥ 4 réussis monte, ≤ 2 descend.
- Mosquée : Dhor, Asr, Maghrib d'abord, à partir de 3 fois « maison » ; objectif valable le jour même.
- Prévention : déclencheur répété (≥ 2), avec créneau si ≥ 2 écarts dans la même tranche ; sinon créneau seul. Crée un bouclier permanent.
- Reprise douce (lendemain d'écart, 48 h si non réussie, ou 2 partielles) : cibles progressives abaissées d'un palier ; seule la prévention est proposée.
- Accepter ou ignorer masque la proposition 7 jours (mosquée : 1 jour).

## Hadiths

**Règle absolue : aucun texte rédigé ou complété de mémoire** (ni par une personne pressée, ni par une IA). Chaque texte vient d'un recueil français vérifiable. Le corpus livré vient de www.hadithdujour.com (non recoupé avec les recueils).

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
- `.ics` : 7 ou 30 jours, heures locales flottantes (seul `DTSTAMP` est en UTC, imposé par la norme). Par défaut Fajr, Dhor, Icha à 10 min.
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
- Objectifs surérogatoires : activables dans Préférences.
- Non testé sur un vrai téléphone : installation, vibration, téléchargements (.json, .ics) en mode installé iOS, presse-papiers.
- Sync GitHub testée avec une API simulée, jamais avec un vrai dépôt.
- Une proposition acceptée pendant une démo modifie de vrais objectifs (la purge ne les annule pas).
- `npm audit` : alertes modérées dans les outils de build, absentes de l'application livrée.

## Journal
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

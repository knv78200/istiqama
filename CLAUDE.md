# Istiqama — règles du projet

PWA personnelle, 100 % locale. Lire PROJECT.md avant de travailler.

## Règles non négociables
- Interface en français naturel uniquement.
- Mobile d'abord : 375 px de large, cibles tactiles ≥ 44 px.
- Zéro backend, zéro donnée ou ressource externe (polices et icônes embarquées).
- Zéro date en UTC : `localDate()` / `localDateTime()` de `src/lib/date.ts` (fuseau de l'appareil, clôture à minuit). Jamais `toISOString()`.
- Zéro hadith inventé : aucun texte sans source vérifiable fournie par l'utilisateur.
- Libellés sensibles uniquement via `label()` de `src/lib/labels.ts` (mode discret).
- Composants légers et modulaires ; pas de dépendance ni d'abstraction sans besoin réel.
- Économie de tokens : lire seulement les fichiers utiles, modifier plutôt que réécrire.

## Commandes
- `npm run dev` · `npm test` · `npm run build` · `npm run preview` · `npm run validate:hadiths` · `npm run import:hadiths -- fichier.json`

## Pièges
- Changer un index Dexie = nouvelle `db.version(n)`.
- Changer un champ dans `src/db/schema.ts` = vérifier la compatibilité des anciennes sauvegardes (`SCHEMA_VERSION`).
- `crypto.subtle`, service worker et stockage persistant exigent HTTPS ou localhost.
- Fin d'étape : mettre à jour le journal de PROJECT.md.

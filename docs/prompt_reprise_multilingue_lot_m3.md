# Prompt de reprise — Multilingue, lot M3 « Textes et traductions »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

## Objectif

Afficher l'interface joueur dans la langue de la session (fr / en / de, es possible) à partir de
traductions **en base**, gérées dans le back-office : table `translations`, catalogue français typé,
interface joueur externalisée, éditeur « Traductions » (volet 3 d'Expérience › Langues), brouillons
LLM, statut périmé, porte de publication. Le français ne change pas.

## État vérifié (30 novembre 2026)

- Lot M1 livré (langue de session, `src/services/locale/`, statut par langue, sélecteur, garde
  `noHardcodedLocale.test.ts`) et lot M2 livré (`ava_locale_services`, STT et TTS par langue,
  volet 2 « Services par langue », Atelier de parole par langue) : voir le CHANGELOG et les sections
  « Exécution M1 » et « Exécution M2 » de [plan_multilingue_ava.md](plan_multilingue_ava.md).
- **Vérifier d'abord** : `sessions.locale` existe-t-elle sur Lovable (lecture par le MCP Lovable Ava,
  projet `1265958d-b74e-40f2-917d-182fe05163fc`) ? Lovable a enregistré la migration le 30 novembre
  (`drizzle/migrations/0028_session_locale.sql`, commit `c4e38b2f`) ; si elle manque malgré tout, le
  signaler à Ulrich comme unique action humaine (faire appliquer
  `supabase/migrations/20261130120000_session_locale.sql` par le chat Lovable).
- Vérifier aussi : les Edge Functions M2 (`proxy-tts`, `proxy-tts-cartesia`, `proxy-stt-whisper`,
  `proxy-stt-gradium`) ont-elles été redéployées par Lovable ? L'écoute d'Ulrich (Max et Emma, EN et
  DE) a-t-elle eu lieu, et ses décisions de voix sont-elles consignées ? Ne pas les refaire.
- Exception restante de la garde pour M3 : `src/services/newsletterSubscribe.ts` (langue
  d'inscription) ; M3 la fait passer par `src/services/locale/` et retire sa ligne de
  `REMAINING_EXCEPTIONS`.
- Tâche Notion (Gamilab) : <https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac>.

## Périmètre de M3 (plan, sections 3.2, 3.7 et 4)

1. Migration `translations` (colonnes de la section 3.2 : portée environnement × langue, `scope`,
   `entity_id`, `field`, `value`, `source_text`, `source_hash`, `status` brouillon → relu → validé,
   `périmé`, origine, relecteur, dates) avec RLS : lecture anonyme des seules lignes `validé`
   (et `relu` en sandbox). Appliquée par le chat Lovable : **une seule action humaine**.
2. Catalogue français typé dans le code (clés stables, testées) ; un seul appel par langue au
   démarrage, en cache ; texte manquant : français en sandbox avec alerte, jamais en production.
3. Interface joueur externalisée : accueil, briefing, question du film, appel, fin, confidentialité,
   portes d'accès ; `IndexPRD4.tsx` et `src/components/prd4/*`. Inscription newsletter dans la
   langue de session.
   **Accueil localisé (demande d'Ulrich, 30 novembre 2026).** Aujourd'hui, l'accueil
   (`WelcomeScreen.tsx`) affiche titre, accroche et texte d'introduction en français, et le choix
   Français / English / Deutsch n'arrive qu'après. Attendu :
   - le choix de langue passe **en premier**, au-dessus du texte d'introduction ;
   - le français reste la langue par défaut ;
   - un clic sur une langue **change immédiatement** tous les textes de l'accueil (titre, accroche,
     introduction, bouton « Commencer »), sans rechargement ni lancement de session ;
   - la suite du parcours (briefing, film, appel, fin) reste dans la langue choisie.
   Les traductions de la langue choisie se chargent au clic (cache, un appel par langue). Une
   langue sans traduction validée n'apparaît pas hors sandbox. E2E : clic sur English → texte
   d'accueil anglais avant « Start », retour Français → texte d'origine identique.
4. Éditeur « Traductions » : filtres portée / statut / langue, français à gauche, langue à droite,
   « Générer un brouillon » (LLM côté serveur), « Marquer relu », « Valider », liste des périmés,
   export et import pour un relecteur externe.
5. Porte de publication : une langue ne passe à « Publique » que si tous ses textes sont validés.

Hors périmètre : prompts et fiches des personnages (M4), lexiques du moteur (M5), vidéos (M6),
avatars (M7), questionnaire et analyse (M8). Le back-office reste en français.

## Invariants

- Français strictement inchangé : suites existantes vertes sans modifier leurs attentes.
- Langue fixe par session ; lecture de la langue uniquement par `src/services/locale/`.
- Notion reste la source française ; **base Caractères Notion en lecture seule** ; aucune écriture
  Notion hors tâches. Aucun texte français dupliqué en base.
- Secrets côté serveur ; Lovable seule chaîne de livraison ; accès base par le MCP Lovable Ava ;
  rien en production.
- Toute dépense LLM (brouillons au-delà de quelques textes) : accord d'Ulrich avec le montant estimé.

## Validations

`npm run test:quality` et `npm run test:delivery` verts ; test du catalogue (toutes les clés
présentes en français) ; garde `noHardcodedLocale.test.ts` sans la ligne M3 ; E2E : accueil qui bascule
de langue au clic, parcours complet sans voix en `en` affiche l'anglais, `fr` inchangé, langue sans traduction validée refusée à la
publication. Essai réel en sandbox après synchro Lovable.

## Recette humaine (distincte de la livraison technique)

Parcours complet sans voix en EN et DE sur sandbox-ulrich ; export remis au relecteur natif.

## Livraison

Branche du lot depuis main à jour, commit, push, PR, CI complète verte sur le HEAD exact, puis
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`
(garde en arrière-plan), nettoyage de la branche, vérification de main et de la synchro Lovable.
Mettre à jour le plan, `docs/etat_courant.md`, le CHANGELOG et la tâche Notion dans la branche.

## Première action

`git status`, `git fetch --prune`, six commits de main, puis lire `src/services/locale/`,
`src/components/admin/LocalesTab.tsx`, `src/components/prd4/WelcomeScreen.tsx`,
`src/services/newsletterSubscribe.ts` et la section 3.2 du plan.

## Passation

Un seul lot, puis s'arrêter. À la clôture de M3, livrer dans le même tour le prompt du lot suivant
(`docs/prompt_reprise_multilingue_lot_m4.md`, personnages), avec cette même obligation de passation.

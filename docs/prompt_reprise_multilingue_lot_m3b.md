# Prompt de reprise — Multilingue, lot M3b « Écrans joueur traduits »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Ne pas lancer avant** : (1) la fin de la campagne de tests en visio du 11 au 26 décembre sur
sandbox-benoit (ce lot change des écrans joueur) ; (2) la décision d'Ulrich sur le texte d'accueil et
le rôle du joueur (cartes du briefing). Si l'un manque, s'arrêter et le dire.

---

Ava — lot « Multilingue M3b : écrans joueur dans la langue de la session » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md,
git status, les six derniers commits de main, le début du CHANGELOG, puis
[plan_multilingue_ava.md](plan_multilingue_ava.md) (sections 3.2, 3.7, 4 et « Exécution lot M3a ») et
[prompt_reprise_multilingue_lot_m3.md](prompt_reprise_multilingue_lot_m3.md) (périmètre complet de M3,
dont l'accueil localisé demandé le 30 novembre).

## État vérifié à la clôture de M3a (8 décembre 2026)

- M3a sur main (voir le CHANGELOG « Multilingue, lot M3a ») : table `translations` (RLS : joueurs →
  `validated` de production ; testeur invité → `reviewed`/`validated` de sa sandbox), catalogue
  français `src/services/locale/catalog.ts` (34 clés, chaque texte vérifié mot pour mot dans son
  fichier par `catalog.test.ts`), `loadUiTranslations` (un appel par langue et environnement, cache) et
  `createUiTextLookup` (texte manquant : français, alerte en sandbox, erreur en production), éditeur
  Expérience › Langues › Traductions, brouillons LLM à coût affiché. Newsletter dans la langue de
  session. Aucun écran joueur ne lit encore le catalogue.
- Revérifier sur origin/main et par le MCP Lovable Ava (`1265958d-b74e-40f2-917d-182fe05163fc`, lecture
  seule) : la table `translations` existe (appliquée par Lovable le 8 décembre, `0032_translations_table`, 0 ligne à la clôture de M3a) ;
  nombre de lignes par langue et statut.
- Statuts de langue lus le 8 décembre : anglais et allemand « Sandbox » sur sandbox-ulrich,
  sandbox-romed et sandbox-benoit (le sélecteur s'y affiche) ; espagnol fermé ; production : aucune
  ligne (français seul).
- Edge Functions M2 (`proxy-tts`, `proxy-tts-cartesia`, `proxy-stt-whisper`, `proxy-stt-gradium`) :
  redéploiement consigné dans la tâche Notion M (30 novembre, depuis main `0ea5d546`) ; effet réel en
  langue `en` à constater lors d'une vraie session en sandbox ; écoute EN/DE de Max et Emma par Ulrich, non consignée — ne pas la faire à sa place.
- PR ouvertes à préserver : #24, #235, #263. Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M3b)

1. **Écrans joueur sur le catalogue** : `uiText(key)` (lookup de la langue de session, fourni par
   `src/services/locale/`) dans `WelcomeScreen`, `PublicAccessGate`, `FilmQuestionScreen`,
   `VolunteerBriefingScreen`, `CallingMaxScreen`, puis conversation, fin, confidentialité, portes
   d'accès invitées ; ajouter au catalogue les textes restants (cartes du briefing selon la décision
   d'Ulrich, conversation, fin). Quand un écran lit sa clé, retirer son `file` du contrôle mot pour mot
   de `catalog.test.ts` et vérifier à la place que l'écran appelle la clé.
2. **Accueil localisé** (demande du 30 novembre) : le choix de langue en premier, au-dessus du texte ;
   français par défaut ; un clic bascule aussitôt titre, accroche, introduction et bouton (traductions
   chargées au clic, en cache) ; la suite du parcours reste dans la langue choisie.
3. **Porte de publication** : Expérience › Langues refuse « Publique » pour une langue dont un texte du
   catalogue n'est pas `validated` (ou est périmé) dans l'environnement ; hors sandbox, une langue
   incomplète n'apparaît pas au sélecteur.
4. **Export / import** pour le relecteur externe (CSV ou JSON : clé, écran, français, traduction,
   statut) ; l'import écrit des brouillons `origin = import`, jamais des validés.
5. E2E : clic sur English → accueil anglais avant « Start », retour Français → texte identique à
   l'origine ; parcours sans voix en `en` ; `fr` strictement inchangé ; langue incomplète refusée à la
   publication.

## Limites

- Français affiché strictement inchangé (suites existantes vertes sans changer leurs attentes) ;
  aucune production, aucun réglage changé sans demande ; aucune Edge Function redéployée sans accord ;
  base Caractères Notion en lecture seule, écriture Notion limitée à la tâche M (point daté, relu) ;
  toute dépense LLM au-delà de l'estimation affichée (< 0,05 $) : accord d'Ulrich avec le montant.
- Un seul agent actif sur Ava : si Ulrich annonce un autre chantier, s'arrêter à un point propre
  (branche poussée, état décrit) et le dire.

## Validations

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` avant push ; captures de
l'accueil en `fr` puis `en` en local ; essai réel en sandbox après synchro Lovable.

## Livraison

Selon AGENTS : branche du lot depuis main à jour, commit, push, PR, CI verte sur le HEAD exact, garde
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`
(en arrière-plan), nettoyage de notre branche, vérification de main et de la synchro Lovable ;
`docs/etat_courant.md`, CHANGELOG et plan multilingue à jour dans la branche.

## Première action

`git status`, `git fetch --prune`, six commits de main ; lire `src/services/locale/catalog.ts`,
`src/services/locale/translations.ts`, `src/components/prd4/WelcomeScreen.tsx`,
`src/components/admin/TranslationsPanel.tsx`.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), puis le prompt de reprise du lot suivant
(`docs/prompt_reprise_multilingue_lot_m4.md`, personnages) précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), avec cette même obligation.

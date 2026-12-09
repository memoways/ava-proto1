# Prompt de reprise — Multilingue, lot M9b « Parcours allemand vérifié de bout en bout »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien à faire. Le lot ne change aucun réglage ; il propose les réglages de voix et d'écoute
allemands et attend l'accord d'Ulrich pour les saisir.

---

Ava — lot « Multilingue M9b : parcours allemand vérifié de bout en bout » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (« Exécution lot M10 »,
« Exécution lot M9a, suite »), tests/e2e/prd4-happy-path.spec.ts et scripts/eval-judge/languageCheck.ts.

## État vérifié le 9 décembre 2026 (à revérifier)

- Allemand prêt côté textes : 574 traductions validées (écrans 323, répliques 23, questions 12 dans sandbox-ulrich et
  6 ailleurs, textes vidéo 216), relues dans les cinq environnements. Registre « suivre le français » : « du » sur le
  parcours, « Sie » au questionnaire à la voix et à sa relecture (`REGISTER_RULES`, `translationDrafts.ts`).
- Allemand « Sandbox » partout, production comprise ; statut à ne pas changer. Site publié sur `d67788e1` au début
  du lot M9a suite : relire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation.
- Non vérifié : le parcours allemand complet n'a jamais été joué (accueil → briefing → appel → questionnaire à la
  voix → relecture → remerciement). Voix DE de Max et Emma non choisies ; STT Gamilab français seulement (repli
  Deepgram) ; dictionnaire des noms propres vide ; teaser et sous-titres français ; aucun natif n'a relu.
- Campagne de tests du 11 au 26 décembre (sandbox-benoit) : rien ne doit changer pour une session française ou
  anglaise. Chantier « fidélité des faits » (F4b attend Romed) : ne pas y toucher.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif

1. E2E du parcours allemand complet (comme le parcours anglais du lot M10) : chaque écran en allemand, aucun texte
   français visible hors teaser et extraits, « du » sur le parcours et « Sie » au questionnaire à la voix, un échange
   à la voix simulé ; parcours français et anglais inchangés.
2. Essai simulé des personnages en allemand (`npm run eval:language`, juge `native_language`) sur sandbox-ulrich :
   **annoncer le coût estimé avant** (plafond 0,50 $ sans accord supplémentaire) ; rapport dans docs/eval.
3. Inventaire en lecture seule des services allemands (Expérience › Langues › « Services par langue » et
   « Synchro labiale ») dans les cinq environnements ; proposer les réglages de voix et d'écoute à saisir (voix DE de
   Max et Emma, fournisseur STT, noms propres), **sans les saisir**.

## Limites

Français et anglais inchangés ; aucun changement de statut de langue ni publication production sans accord explicite
d'Ulrich ; toute dépense annoncée avant ; aucune migration, Edge Function, base Notion ou réglage sans accord ;
traductions validées non modifiées (un défaut trouvé est noté, pas corrigé) ; Base Caractères Notion en lecture seule
(interdiction formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas d'accès au Trousseau ; aucun appel
réel avec avatar sans accord.

## Validations et livraison

npm run test:quality, npm run test:delivery, npm run test:e2e:prepush ; branche du lot depuis main à jour, PR, CI
verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs
--pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de main. État courant, CHANGELOG
et plan à jour ; SHA final consigné dans la tâche Notion M.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise du
lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

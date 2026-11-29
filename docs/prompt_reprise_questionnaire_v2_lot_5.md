# AVA — Reprise questionnaire v2, lot 5 : nouvelle recette voix d'Ulrich, puis réglages fins

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant, ou la mention qu'aucun lot ne suit.

## Objectif

Ulrich repasse le questionnaire à la voix sur iPhone (sandbox) après le lot 4. L'agent lit la nouvelle ligne Notion,
recueille le verdict d'Ulrich et applique **seulement** les réglages fins qu'il demande (texte, relances, boutons,
notes). Si Ulrich ne demande rien, le lot se clôt sans code.

## État vérifié au départ (29 novembre)

- Lot 4 fusionné sur main (voir le CHANGELOG, « Questionnaire v2, lot 4 ») : relances seulement si l'essentiel manque,
  questions courtes, note proposée validée par « Question suivante », un bouton principal à la fois, croix « Quitter
  le questionnaire », dimension en titre avec barre de progression, texte de l'email clarifié.
- Banc des relances : `npm run eval:questionnaire-followup` (42/42, [rapport](eval/questionnaire_followup_bench_20261129.md)).
- Essai réel : `4ee8297b-44d9-4d7a-84a1-fe186085f985` (téléphone, aucune relance, ligne restée « En cours » à l'étape
  6 car « Rate limit exceeded ») et `9c0f1d51-ac09-43a9-832d-4cec782b726c` (bureau, sortie par la croix). Lignes de
  test conservées, rien supprimé.
- **Limite `sync-questionnaire` : 40 envois par heure et par compte.** Une passe complète en consomme ≈ 11. Plus de
  trois passes par heure sur le même compte (recette + essais d'agent) bloquent la fin des lignes. Prévenir Ulrich ;
  ne pas relever la limite sans sa décision.
- L'envoi de la synthèse par email **n'existe pas** (l'email est seulement stocké, avec deux opt-ins). Lot séparé
  possible si Ulrich le veut.
- La tâche Notion « Mise à jour questionnaire »
  (https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) décrit encore les anciens « points à couvrir »
  (crédibilité avec un exemple, moment d'hésitation, malaise) : Ulrich décide s'il la met à jour.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`. Puis **À toi maintenant** pour
Ulrich : une seule action, repasser le questionnaire à la voix sur iPhone (sandbox), et donner le Session ID ou
répondre « fait ». Ensuite, lire la ligne Notion correspondante (base « Questionnaire AVA »,
`collection://31d62322-e595-8036-af64-000b1236aaf2`, lecture seule, Gamilab get-self
`7e1a9a09-09cb-4deb-a306-83a29b831bc2`) et demander son verdict s'il ne l'a pas donné.

## Sources

- Code : `src/components/prd4/ConversationalQuestionnaire.tsx`, `src/components/prd4/ConversationalReview.tsx`,
  `src/services/conversationalQuestionnaire.ts` (questions, `COVERAGE_POINTS`, `SECONDARY_ASPECTS`),
  `src/services/settingsService.ts` (`DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`), `src/services/conversationalFollowUp.ts`.
- Plan : `docs/plan_questionnaire_conversationnel.md`, « Exécution lot 4 ». Grille :
  `docs/eval/questionnaire_v2_recette_grille.md`.

## Limites d'autorisation

- Schéma Notion et Base Caractères intouchables ; seules les tâches Notion se mettent à jour.
- Note vide = non évalué, jamais 0 ; note IA à part. Vouvoiement. La relance ne cite aucune mesure.
- Ne rien supprimer sans accord d'Ulrich. Production distincte, non publiée sans accord.
- Tout appel payant (banc, essai) : annoncer le coût avant, plafond explicite.

## Validations (si du code change)

`npm run test:quality`, `npm run test:delivery`, E2E conversationnels de `tests/e2e/prd4-happy-path.spec.ts` verts ;
banc des relances rejoué si le prompt change ; captures téléphone (375 px) et bureau regardées.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion par
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, CHANGELOG, STORY, `docs/etat_courant.md`, plan et tâche Notion
à jour. Sans code : consigner le verdict dans le plan et la tâche Notion, par PR documentaire.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant
(`docs/prompt_reprise_questionnaire_v2_lot_<id>.md`) ou dire explicitement qu'aucun lot ne suit, avec cette même
obligation.

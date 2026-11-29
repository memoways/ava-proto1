# AVA — Reprise questionnaire v2, lot 4 : recette voix humaine puis réglages motivés

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant, ou la mention qu'aucun lot ne suit.

Sources :

- Tâche Notion « Mise à jour questionnaire » (Gamilab, vérifier get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) :
  https://app.notion.com/p/42362322e5958036bdb0e6de216610fb.
- Plan : `docs/plan_questionnaire_conversationnel.md`, « Exécution lot 3 bis ».
- Grille : `docs/eval/questionnaire_v2_recette_grille.md`.
- Base Notion « Questionnaire AVA » (data source `collection://31d62322-e595-8036-af64-000b1236aaf2`) : **ne pas
  modifier le schéma**. Base Caractères en lecture seule.

## État vérifié au départ (lot 3 bis, 29 novembre)

- Limite `sync-questionnaire` à 40 par heure (relue). `proxy-llm` et `sync-questionnaire` déployés (constaté par
  l'usage).
- Essai réel sur sandbox, réponses écrites, micro simulé : complet `245e38bf-67ac-4399-9c0d-4f8cb87ecdf7`, abandonné
  `bb4ddab7-3224-4fed-bb91-4e404c6b4624`. Les deux lignes Notion sont conformes. Elles sont conservées.
- Relances observées conformes aux points à couvrir (modèle `openai/gpt-5.6-luna` via `LLM_MODEL`, prompt
  `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`). Notes proposées toutes à un point près. Aucun réglage fait.
- Jamais fait : recette voix réelle sur iPhone par une personne.

## Objectif du lot 4

1. **Recueillir le retour humain** : demander à Ulrich (une seule action) de passer le questionnaire à la voix sur
   iPhone en sandbox, puis de remplir la grille ou de répondre point par point. Ne pas présenter la recette comme
   faite sans ce retour. Relire ensuite sa ligne Notion par Session ID (lecture seule).
2. **Réglages motivés seulement** : selon les retours, ajuster le prompt de relance (par ex. si une relance paraît
   insistante), les points à couvrir (dans la tâche Notion, avec Ulrich), le seuil de confiance (0,6), les textes des choix rapides ou le
   prompt de note. Défauts dans `src/services/settingsService.ts` ; vérifier d'abord une surcharge admin
   (`admin_settings`, clé `ava_questionnaire_followup_settings`). Sans retour qui le motive : aucun changement.
3. Si le prompt de relance change : rejouer un petit banc reproductible (réponses complètes et incomplètes des
   étapes 1 à 5), en annonçant son coût avant, pour vérifier « relance seulement si un point manque ».

## Invariants

- Une note vide = non évalué, jamais 0. Note IA toujours à part de la note validée.
- Le mapping n'écrit que des colonnes existantes. La relance ne cite aucune mesure de session.
- Lignes Notion de test : noter leur Session ID ; ne rien supprimer sans accord d'Ulrich.

## Validations

- `npm run test:quality` et `npm run test:delivery` verts si du code change ; E2E conversationnels concernés.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` si du code ou des docs changent : branche du lot, CI complète sur la PR au HEAD exact
contenant main à jour, fusion par `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` (via
`~/CodeProjects/_shared/scripts/github-delivery-exec`), CHANGELOG, STORY, `docs/etat_courant.md` et plan à jour,
tâche Notion mise à jour (point daté). Un changement de défaut côté Edge Function demande un redéploiement Lovable.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant
(`docs/prompt_reprise_questionnaire_v2_lot_<id>.md`) ou dire explicitement qu'aucun lot ne suit, avec cette même
obligation.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, puis demander à Ulrich son
retour de recette (grille), sans rien modifier avant.

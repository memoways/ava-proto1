# AVA — Reprise questionnaire v2, lot 3 : essai réel vers Notion et réglages après recette

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant (ou la mention qu'aucun lot ne suit).

Sources :

- Tâche Notion « Mise à jour questionnaire » (Gamilab, vérifier get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) :
  https://app.notion.com/p/42362322e5958036bdb0e6de216610fb (« Principes », « Questions », mapping, « Brief »).
- Plan : `docs/plan_questionnaire_conversationnel.md`, « Exécution lot 1 » et « Exécution lot 2 ».
- Banc : `docs/eval/questionnaire_score_bench_20261129.md`.
- Base Notion « Questionnaire AVA » (`31d62322e595804795cbca5bf679d053`, data source
  `collection://31d62322-e595-8036-af64-000b1236aaf2`) : **ne pas modifier le schéma**. Base Caractères en lecture
  seule.

## État vérifié au départ (lot 2 livré le 29 novembre, voir le SHA de main dans le CHANGELOG / la tâche Notion)

- `conversational-v2` complet : accueil, étape 0 (Âge, Familiarité), étapes 1–6 ouvertes avec relance ciblée
  (`COVERAGE_POINTS`) et note inférée puis validée (`google/gemini-2.5-flash`, seuil de confiance 0,6), choix rapides
  de l'étape 6 (Durée ressentie, Recommandation), étape 7 (Contexte d'usage, Prêt à payer, Montant, Dernier mot),
  repère X/7, « Dernière étape » 0–7, « … note IA » écrite à part. Tests unitaires et E2E (clavier, `@iphone`,
  `@ipad`) verts.
- Le 29 novembre, la limite `sync-questionnaire` était **encore à 5** par heure : la migration
  `supabase/migrations/20261129120000_sync_questionnaire_progressive_rate_limit.sql` n'était pas appliquée.
- `sync-questionnaire` (mapping partagé) et `proxy-llm` (`response_format` optionnel) doivent être redéployés par
  Lovable ; sans `proxy-llm` redéployé, le schéma JSON est ignoré, la sortie JSON du prompt suffit.
- Jamais fait : envoi réel vers Notion, recette voix réelle sur téléphone.

## Objectif du lot 3

1. **Vérifier en lecture seule** (MCP Lovable, projet `1265958d-b74e-40f2-917d-182fe05163fc`) la limite :
   `SELECT substring(pg_get_functiondef('public.consume_game_rate_limit(text,uuid)'::regprocedure) from '''sync-questionnaire'', *[0-9]+, *[0-9]+')`.
   Si elle est encore à 5 : une seule action pour Ulrich (coller la demande d'application de la migration dans le
   chat Lovable), puis s'arrêter là pour ce point. Vérifier aussi que les Edge Functions déployées contiennent le
   code du lot 2 (`get_edge_function` ou journal), sans redéployer soi-même hors Lovable.
2. **Essai réel sur sandbox** (une fois la limite à 40) : un questionnaire complet et un questionnaire abandonné à
   mi-parcours, au navigateur local connecté. Vérifier dans Notion (lecture seule) : une seule ligne par Session ID,
   « En cours » puis « Complété », « Dernière étape », notes et « note IA » séparées, choix rapides avec les bonnes
   options, verbatim avec « Relance — … ». Annoncer à Ulrich tout coût d'appel modèle avant l'essai.
3. **Recette humaine** (Ulrich ou testeur, distincte : ne pas la présenter comme faite) : voix réelle sur iPhone,
   pertinence des relances ciblées, justesse ressentie de la note proposée. Préparer une courte grille, recueillir
   le retour.
4. **Réglages selon les retours seulement** : seuil de confiance, textes des choix rapides, prompt de relance ou de
   note (défauts dans `settingsService.ts`, surcharge admin possible). Pas de changement sans retour qui le motive.

## Invariants

- Une note vide = non évalué, jamais 0. Note IA toujours à part de la note validée.
- Le mapping n'écrit que des colonnes existantes ; aucune colonne ajoutée dans Notion.
- La session n'est jamais transformée en question ; aucune mesure citée dans une relance.
- Lignes Notion de test : les marquer clairement (Nom) ; ne rien supprimer sans accord d'Ulrich.

## Validations

- `npm run test:quality` et `npm run test:delivery` verts si du code change ; E2E conversationnels concernés.
- Preuves de l'essai réel (ligne Notion relue, captures regardées) dans le compte rendu.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` si du code ou des docs changent : branche du lot, CI complète sur la PR au HEAD exact
contenant main à jour, fusion par `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` (via
`~/CodeProjects/_shared/scripts/github-delivery-exec`), CHANGELOG, STORY, `docs/etat_courant.md` et plan à jour,
tâche Notion mise à jour (point daté).

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant
(`docs/prompt_reprise_questionnaire_v2_lot_<id>.md`) ou dire explicitement qu'aucun lot ne suit, avec cette même
obligation.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, puis exécuter la lecture seule
de la limite `sync-questionnaire` ci-dessus.

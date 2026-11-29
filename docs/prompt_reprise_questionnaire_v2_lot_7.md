# AVA — Reprise questionnaire v2, lot 7 : parcours allégé

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant.

## Objectif (décision d'Ulrich du 29 novembre)

Alléger le questionnaire conversationnel `conversational-v2` après la recette voix du lot 5 :

1. **Note** : retirer seulement « Ajouter un mot sur la note » (champ `score_comment`). La note proposée **reste
   modifiable au doigt** (− / +, pastilles) ; ne rien changer à sa validation par « Question suivante ».
2. **Étape « Usage et suite »** : retirer « Seriez-vous prêt à payer pour la vivre ? » (`willing_to_pay`) et le
   montant (`amount`).
3. **Remplacer « Un dernier mot ? »** (`last_word`) par une **question libre d'avis global, à la voix** :
   encouragement, critique, idée, envie, ce à quoi l'expérience a fait penser. Dictée comme les autres réponses
   (façade `src/services/stt` seule entrée STT), écrite à défaut ; texte de la question en dur pour ce lot (il
   deviendra éditable au lot 8).

## État vérifié au départ

- Lot 6 : `sync-questionnaire` écrit par **identifiant de propriété** (`QUESTIONNAIRE_COLUMNS`,
  `resolveNotionProperties` dans `supabase/functions/_shared/questionnaireNotionProps.ts`) ; colonnes de « Questionnaire
  AVA » (`collection://31d62322-e595-8036-af64-000b1236aaf2`, Gamilab) renommées sans « PRD4 » ni « Conv ».
  Vérifier d'abord dans `docs/etat_courant.md` et le CHANGELOG que le redéploiement, le renommage et l'essai réel du
  lot 6 sont bien consignés ; sinon, s'arrêter et le dire.
- Code concerné : `src/components/prd4/ConversationalQuestionnaire.tsx`, `ConversationalReview.tsx`,
  `src/services/conversationalQuestionnaire*.ts`, `src/types/index.ts`, `src/services/sessionMarkdownExport.ts`,
  `src/components/admin/ConversationalQuestionnairesPanel.tsx`, `handsFreeVoice.ts`, le mapping Notion et leurs tests.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, la section « Recette voix
d'Ulrich après le lot 4 » de `docs/plan_questionnaire_conversationnel.md`, et relire le schéma Notion. Puis proposer à
Ulrich, en quelques lignes : le libellé exact de la question d'avis global, et la colonne Notion qui la reçoit
(recommandation : renommer « Dernier mot » en « Avis global » et réécrire sa description, puisque le contenu prend sa
place ; les anciennes lignes gardent leur valeur). Les colonnes « Prêt à payer » et « Montant » ne sont plus écrites ;
les masquer de la vue, les **supprimer seulement sur un « oui » séparé** (les anciennes lignes ont des valeurs). Une
seule action pour Ulrich : valider ou corriger.

## Réalisation

1. Retirer `score_comment` de l'interface (les anciennes données restent lisibles dans l'admin et l'export).
2. Retirer `willing_to_pay` / `amount` de l'étape « Usage et suite » ; ne plus les écrire dans Notion.
3. Question d'avis global à la voix à la place de « Un dernier mot », écrite dans la colonne validée ; titre de fiche
   (`conversationalTitle`) : reprendre l'avis global à défaut du bilan.
4. Synthèse, export Markdown, panneau admin, `QUESTIONNAIRE_COLUMNS` et tests mis à jour.
5. Notion : renommage / description validés par MCP Notion Gamilab après get-self ; aucune donnée ni ligne supprimée.

## Limites d'autorisation

- Base Caractères intouchable. Production distincte, non publiée sans accord. Ne supprimer aucune ligne ; une
  colonne seulement sur un « oui » séparé.
- Tout appel payant (essai réel, message Lovable ≈ 0,5 crédit) : annoncer le coût avant.

## Validations

`npm run test:quality`, `npm run test:delivery`, tests du questionnaire et de `questionnaireNotionProps`, E2E
conversationnels de `tests/e2e/prd4-happy-path.spec.ts` verts ; captures 375 px et bureau ; essai réel sandbox (une
passe, ≈ 11 envois sur 40 par heure) relu colonne par colonne ; recette voix d'Ulrich sur iPhone à lui proposer.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion par
`node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, redéploiement de `sync-questionnaire` par Lovable si le mapping
change, CHANGELOG, STORY, `docs/etat_courant.md`, plan et tâche Notion « Mise à jour questionnaire »
(https://app.notion.com/p/42362322e5958036bdb0e6de216610fb) à jour.

## Lot suivant

**Lot 8 — Questions dans le back-office** : onglet « Questions » dans Admin › Données › Questionnaires (réglage
`admin_settings` sur le modèle de `settingsService.ts`) ; par dimension, question principale + questions
complémentaires en vrac (pas des relances : envoyées seulement si la personne dit très peu, le modèle choisit celle
qui apporte le plus de finesse) ; question d'avis global éditable ; banc des relances rejoué.

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot 8
(`docs/prompt_reprise_questionnaire_v2_lot_8.md`), avec cette même obligation.

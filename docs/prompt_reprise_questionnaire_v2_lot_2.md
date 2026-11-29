# AVA — Reprise questionnaire v2, lot 2 : choix rapides, relance ciblée, note inférée

Dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), en
français. Lovable / Lovable Cloud est l'unique chaîne de livraison. Une action humaine à la fois. Un seul lot, puis
arrêt avec le prompt du lot suivant.

Sources :

- Tâche Notion « Mise à jour questionnaire » (Gamilab, vérifier get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) :
  https://app.notion.com/p/42362322e5958036bdb0e6de216610fb. Lire « Principes », « Questions », le mapping et le
  « Brief pour Claude ».
- Plan : `docs/plan_questionnaire_conversationnel.md`, section « v2 — Mise à jour questionnaire » et « Exécution
  lot 1 (29 novembre 2026) ».
- Base Notion « Questionnaire AVA » (`31d62322e595804795cbca5bf679d053`, data source
  `collection://31d62322-e595-8036-af64-000b1236aaf2`) : **ne pas modifier le schéma**. Base Caractères en lecture
  seule.

## État vérifié au départ (lot 1 livré le 29 novembre)

- `conversational-v2` : accueil (mention de confidentialité, « D'accord »), six étapes ouvertes `start_role`,
  `interface`, `characters`, `immersion`, `technical`, `wrap_up` (textes de la tâche, vouvoiement), repère « X/6 »,
  radar à cinq axes (`RADAR_DIMENSIONS`), synthèse éditable, « Valider et envoyer ».
- Enregistrement progressif : `createConversationalNotionSync` (`src/services/prd4Questionnaire.ts`) envoie
  l'ouverture puis chaque état validé ; `sync-questionnaire` retrouve la ligne par Session ID, met « En cours » puis
  « Complété », ne rouvre jamais une ligne complétée. Mapping pur dans
  `supabase/functions/_shared/questionnaireNotionProps.ts`, testé contre la liste des colonnes existantes
  (`src/services/questionnaireNotionProps.test.ts`).
- Relance : la v1 (`conversationalFollowUp.ts`, `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`, passé au vouvoiement),
  relance libre sur réponse vague ou contradictoire. Note : au toucher ou dite puis confirmée (`detectSpokenScore`).
- Colonnes encore vides : « … note IA », Âge, Familiarité interactif, Durée ressentie, Recommandation, Contexte
  d'usage, Prêt à payer, Montant, Dernier mot.
- **À vérifier en premier** : la migration `supabase/migrations/20261129120000_sync_questionnaire_progressive_rate_limit.sql`
  (`sync-questionnaire` 5 → 40 par heure et par joueur) est-elle appliquée ? Lecture seule via MCP Lovable (projet
  `1265958d-b74e-40f2-917d-182fe05163fc`) :
  `SELECT substring(pg_get_functiondef('public.consume_game_rate_limit(text,uuid)'::regprocedure) from '''sync-questionnaire'', *[0-9]+, *[0-9]+')`.
  Si la valeur est encore 5, le dire à Ulrich (une action : coller le SQL dans le chat Lovable) avant tout test réel.
- Envoi réel vers Notion du lot 1 : non essayé au moment de la clôture.

## Objectif du lot 2

1. **Étape 0 (profil)** avant l'étape 1 : choix rapides Âge et Familiarité interactif ; **étape 6** : choix rapides
   Durée ressentie et Recommandation 1–5 après la réponse ouverte ; **étape 7 (usage et suite)** : Contexte d'usage
   (plusieurs choix), Prêt à payer puis Montant si Peut-être/Oui, « Un dernier mot ? » facultatif avec « Passer ».
   Repère X/7, « Dernière étape » 0–7. Valeurs exactes des options Notion.
2. **Relance ciblée** : une liste de points à couvrir par étape (dans la tâche) ; réécrire le prompt pour qu'il
   reçoive question, points et réponse, et renvoie au plus une relance sur le point manquant le plus important (25
   mots maximum, vouvoiement, sans suggérer de réponse ni citer de mesure ; pas de relance si tout est couvert).
   Mettre à jour `DEFAULT_QUESTIONNAIRE_FOLLOW_UP_PROMPT`. Étape 5 : les mesures orientent l'angle sans être citées.
3. **Note inférée puis validée** : sortie typée `{score: 1–5 | null, confidence: 0–1}` par OpenRouter (sortie JSON
   schema), petit banc d'essai sur des verbatims réels pour choisir le modèle ; évaluer TypeSafe AI seulement s'il
   apporte un gain net. « Je dirais 4/5 — est-ce correct ? » : ✓, − / +, « je préfère ne pas noter » (null, jamais
   0). Confiance faible ou texte vide : demander directement la note. Enregistrer la note proposée (« … note IA ») et
   la note validée séparément.
4. Bouton micro mis en avant (gros bouton), clavier toujours disponible.

## Invariants

- Une note vide = non évalué, jamais 0. Le verbatim contient la réponse, puis « Relance — … » et sa réponse.
- Le mapping n'écrit que des colonnes existantes (étendre la liste du test si une colonne est enfin écrite, jamais
  en ajouter dans Notion).
- La session n'est jamais transformée en question ; aucune mesure citée.
- Un coût de banc d'essai réel annoncé à Ulrich avant de le lancer.

## Validations

- `npm run test:quality` et `npm run test:delivery` verts ; E2E conversationnels (clavier, `@iphone`, `@ipad`).
- Tests de la tâche : questionnaire complet, abandon à mi-parcours (ligne « En cours » conservée), réponse écrite,
  note ajustée, « ne pas noter », relance absente si tout est couvert, affichage mobile (captures regardées).
- Recette humaine distincte : ne pas la présenter comme faite.

## Livraison

Selon `CLAUDE.md` / `AGENTS.md` : branche du lot, CI complète sur la PR au HEAD exact contenant main à jour, fusion
par `node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge` (via
`~/CodeProjects/_shared/scripts/github-delivery-exec`), CHANGELOG, STORY, `docs/etat_courant.md` et plan à jour,
tâche Notion mise à jour (point daté).

## Prompt de reprise obligatoire

À la clôture, livrer dans le même tour le prompt autonome du lot suivant
(`docs/prompt_reprise_questionnaire_v2_lot_<id>.md`) ou dire explicitement qu'aucun lot ne suit, avec cette même
obligation.

## Première action

Lire `docs/etat_courant.md`, `git status`, les six derniers commits de `origin/main`, puis exécuter la lecture seule
de la limite `sync-questionnaire` ci-dessus.

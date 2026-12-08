# Prompt de reprise — Multilingue, lot M5 « Règles du moteur dans la langue de la session »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : avoir fait un appel en anglais (voir qu'Emma et Max répondent en anglais). Les répliques
scriptées peuvent être validées avant ou après.

---

Ava — lot « Multilingue M5 : règles du moteur en anglais » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis
[plan_multilingue_ava.md](plan_multilingue_ava.md) (sections 3.5, 4, « Exécution lot M4 »).

## État à la clôture de M4 (8 décembre 2026) — à revérifier

- Max et Emma reçoivent un contrat de langue hors français ; essai simulé en anglais réussi
  ([rapport](eval/langue_en_20261208.md)). Prompt français inchangé.
- Répliques scriptées traduisibles, **aucune traduite** à la clôture : relire `translations_global`, portée
  `character`, par le MCP Lovable Ava (`1265958d-b74e-40f2-917d-182fe05163fc`, lecture seule).
- Recherche de souvenirs directe dans la langue du joueur (aucune reformulation en direct) : demander à Ulrich sa
  décision seulement si elle bloque le lot.
- Le site publié a suivi main sans publication lancée par l'agent : toute fusion peut arriver en production,
  campagne de tests du 11 au 26 décembre.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 8 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M5, anglais ; allemand avec M9)

1. Inventorier les expressions françaises du moteur (demande d'un autre personnage, accord, refus, report, gravité,
   identité et nom d'un autre, au revoir et départ brusque, demande de compte, relation, découpe de phrases, choix
   d'extraits) et dire lesquelles s'exécutent encore.
2. Les sortir vers un lexique typé par langue (`src/services/lexicon/`), français au comportement exactement
   identique (tests actuels inchangés), anglais avec son corpus de phrases. Quand le lexique ne conclut pas, la
   preuve du Game Master tranche, comme aujourd'hui.
3. Messages d'erreur et notifications du parcours joueur restés en français : au catalogue d'interface.
4. Vérifier, sans rien régler, si un extrait vidéo peut être choisi dans une session anglaise ; sinon le dire avec
   le correctif proposé.

Le questionnaire à la voix reste à M8 sauf demande.

## Limites

Français inchangé ; Base Caractères Notion en lecture seule, interdiction formelle ; aucune traduction écrite ni
validée par l'agent ; aucun réglage, aucune production, aucune Edge Function sans accord ; toute dépense LLM
annoncée avant, et au-delà de l'estimation seulement avec accord ; Notion limité à la tâche M ; un seul agent actif.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` ; entrées et décisions françaises
identiques avant / après (banc S1 en `--inputs-only`, gratuit). Branche du lot depuis main à jour, PR, CI verte sur
le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N
--head SHA --merge` en arrière-plan, nettoyage, vérification de main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action pour Ulrich « À toi maintenant », puis le prompt
de reprise du lot suivant (M8) précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le
lancer, comment), avec cette même obligation.

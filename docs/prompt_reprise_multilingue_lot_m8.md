# Prompt de reprise — Multilingue, lot M8 « Questionnaire et analyse par langue »

**Lot réalisé le 9 décembre 2026** (voir le plan, « Exécution lot M8 »). Conservé pour mémoire.

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien d'obligatoire. Les 60 textes anglais ajoutés par M5 et la réplique « identité » de
Max et d'Emma peuvent être validés avant ou après.

---

Ava — lot « Multilingue M8 : questionnaire à la voix et analyse en anglais » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (sections 3.2, 4,
« Exécution lot M5 »).

## État à la clôture de M5 (8 décembre 2026) — à revérifier

- Règles du moteur dans `src/services/lexicon/` (français inchangé, anglais avec corpus non relu par un natif).
- Catalogue d'interface : 226 textes ; relire dans `translations_global` (MCP Lovable Ava
  `1265958d-b74e-40f2-917d-182fe05163fc`, lecture seule) ce qui est validé. Lu à la clôture de M5, avant fusion :
  166 textes et 21 répliques anglaises validés.
- Anglais « Publique » en production. Le site publié suit main : lire `data-commit-sha` sur
  https://ava-proto1.lovable.app (redirigé) et traiter toute fusion comme pouvant arriver en production, campagne
  de tests du 11 au 26 décembre.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 8 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M8, anglais ; allemand avec M9)

1. Inventorier ce qui reste français dans le questionnaire à la voix : écrans, questions, relances, lecture des
   notes parlées, relances interdites, messages de dictée (`useDictation.ts`), consentement newsletter.
2. Le faire passer dans la langue de la session, français identique au caractère près ; le texte du consentement
   enregistré doit rester celui que la personne a vu (le signaler avant de changer ce qui est stocké).
3. Garder la réponse originale et sa langue ; proposer la traduction française à côté (admin, exports), appel au
   modèle chiffré avant.
4. Langue dans les questionnaires envoyés à Notion et dans les filtres : le proposer avant tout changement de base
   Notion, toute migration ou toute Edge Function (accord d'Ulrich requis).

## Limites

Français inchangé ; Base Caractères Notion en lecture seule, interdiction formelle ; aucune traduction écrite ni
validée par l'agent ; aucun réglage, aucune production, aucune migration ni Edge Function sans accord ; toute
dépense LLM annoncée avant, au-delà de l'estimation seulement avec accord ; Notion limité à la tâche M ; un seul
agent actif.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage, vérification de main ; état
courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action pour Ulrich « À toi maintenant », puis le prompt
de reprise du lot suivant (M6, vidéos) précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant
de le lancer, comment), avec cette même obligation.

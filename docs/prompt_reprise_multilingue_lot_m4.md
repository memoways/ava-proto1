# Prompt de reprise — Multilingue, lot M4 « Personnages dans la langue de la session »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : les migrations M3c et leur correctif appliqués (`docs/prompt_lovable_translations_m3c.md`), le site
publié et l'anglais ouvert. Si `translations_global` n'existe pas en base, le dire et s'arrêter.

---

Ava — lot « Multilingue M4 : Max et Emma répondent dans la langue de la session » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md,
git status, les six derniers commits de main, le début du CHANGELOG, puis
[plan_multilingue_ava.md](plan_multilingue_ava.md) (sections 3.3, 3.5, 4, « Exécution lot M3b » et sa
feuille de route).

## Décision d'Ulrich (8 décembre 2026)

Finir le multilingue, l'anglais d'abord (des testeurs de la campagne ne parlent qu'anglais). Garder la
mécanique actuelle de la cellule de soutien. Le français ne change pas d'un caractère. Feuille de route :
M3b (fait) → **M4** → M5 → M8 → M6 → M7 → M10 ; M9 (allemand) quand un relecteur natif existe.

## État à la clôture de M3c (8 décembre 2026) — à revérifier

- **Traductions globales (M3c)** : table `translations_global`, une ligne par (langue, portée, entité, champ),
  **sans environnement**, la même pour toutes les sandboxes et la production ; joueurs : validées ; testeurs
  invités : relues et validées. L'ancienne table `translations` n'est plus lue par le code. Seule
  l'ouverture d'une langue (`ava_locale_settings`) est par environnement.
- M3b : 166 textes d'interface au catalogue, écrans joueur sur `uiText(clé)` (français si texte absent),
  porte de publication, export / import, validation par sélection (M3c). Français prouvé identique par 55
  instantanés (`src/services/locale/frenchScreens.test.tsx`, à ne jamais mettre à jour sans demande).
- Anglais **ouvert** « Publique » en production le 8 décembre (migrations et correctif d'accès appliqués),
  écrans seulement : **les personnages
  répondent encore en français**, ce lot est donc urgent.
- La session porte sa langue (`sessions.locale`, lot M1) ; STT et TTS suivent la langue (lot M2,
  redéploiement des Edge Functions consigné le 30 novembre ; effet en session `en` à constater, écoute
  EN/DE d'Ulrich non consignée — ne pas la faire à sa place).
- Revérifier sur origin/main et par le MCP Lovable Ava (`1265958d-b74e-40f2-917d-182fe05163fc`, lecture
  seule) : lignes de `translations_global` par langue et statut ; statuts de langue
  (`ava_locale_settings`) par environnement.
- Personnages aujourd'hui : trois compilateurs à gabarit français (`src/agents/maxPromptCompiler.ts`,
  `maxRichPromptCompiler.ts`, `maxOptimizedPromptCompiler.ts`), `maxAgent.ts`, `gravity.ts`,
  `characterRulesInvariant.ts` ; Game Master `gameMasterPRD4.ts` ; juge `src/services/evalJudge*.ts`.
- PR ouvertes à préserver : #24, #235, #263 (relire la liste). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M4)

1. **Contrat de langue** non tronquable dans les trois compilateurs, pour une session hors français :
   langue de sortie, registre (tutoiement ou équivalent), noms propres inchangés, aucun mot français.
   Les faits restent en français (identité, timeline, résumé, souvenirs RAG, mémoire) ; en français, le
   prompt compilé est **identique octet pour octet** à aujourd'hui (test d'égalité).
2. **Phrases scriptées traduites** : accueil du personnage, pause, secours, transfert ; lues dans la
   table `translations_global` (portée personnage, communes à tous les environnements), brouillons générés par l'éditeur avec coût affiché, jamais
   écrits par l'agent ; texte manquant → réplique française actuelle, signalée.
3. **RAG** : la question du joueur est reformulée en français par l'appel de reformulation existant
   (aucun appel supplémentaire), puis cherchée dans l'index français.
4. **Game Master** : reçoit la langue de session, cite le joueur mot pour mot dans sa langue, écrit ses
   conseils en français ; prompt publié inchangé.
5. **Juge** : critère `native_language` (naturel, pas de calque, aucun mot français) et corpus anglais ;
   rapport sur dix échanges avec Max puis Emma en `en`, sans dépense au-delà de l'estimation affichée.

## Limites

- Français strictement inchangé (prompts, répliques, suites existantes sans changer leurs attentes).
- Base Caractères Notion en **lecture seule, interdiction formelle** ; les textes des personnages se
  rédigent dans Notion par Ulrich : aucun texte de personnage généré dans l'application sans son accord,
  et toute instruction ajoutée expliquée (pourquoi, non-redondance).
- Un texte de personnage traduit vaut pour la production dès sa validation : le dire à Ulrich avant.
- Aucune traduction écrite en base par l'agent : brouillons, relecture et validation par Ulrich dans
  l'éditeur. Aucune production, aucun réglage changé, aucune Edge Function redéployée sans accord.
- Toute dépense LLM au-delà de l'estimation affichée exige l'accord d'Ulrich avec le montant.
- Écriture Notion limitée à la tâche M (point daté, relu). Un seul agent actif sur Ava : si Ulrich
  annonce un autre chantier, s'arrêter à un point propre (branche poussée, état décrit) et le dire.

## Validations

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush` avant push ; égalité des
prompts français compilés avant / après ; une session `en` simulée où Max puis Emma répondent en anglais.

## Livraison

Selon AGENTS : branche du lot depuis main à jour, commit, push, PR, CI verte sur le HEAD exact, garde
`~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge`
(en arrière-plan), nettoyage de notre branche, vérification de main et de la synchro Lovable ;
`docs/etat_courant.md`, CHANGELOG et plan multilingue à jour dans la branche.

## Première action

`git status`, `git fetch --prune`, six commits de main ; lire les trois compilateurs, `maxAgent.ts`,
`src/services/locale/translations.ts` et la section 3.3 du plan ; inventorier les phrases scriptées.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action pour Ulrich au format « À toi
maintenant », puis le prompt de reprise du lot suivant (`docs/prompt_reprise_multilingue_lot_m5.md`,
règles du moteur) précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le
lancer, comment), avec cette même obligation.

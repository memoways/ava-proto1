# Prompt de reprise — parole : fragments étrangers en fin de réplique, puis écoute (lot 7)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis la section 7 de `docs/audit_longueur_maniere_de_parler_20261203.md`.

## État vérifié (3 décembre 2026, à revérifier)

- Site publié sur `15540655` (lot 5 et crescendo compris). La fusion du lot 6 (mesure et documents, aucun code de
  l'application) vient après : relire `data-commit-sha` sur `https://proto1.parle-a-ava.com/`.
- Mesure sur 109 tours rejoués : Max médiane 52 → 37 mots, 23 quand le joueur dit six mots ou moins ; 10 % de
  répliques courtes ; image de la porte absente ; « Emma est dans la cuisine » dans 12 répliques. Rien écouté.
- Défaut : 4 répliques sur 109 finissent par des caractères d'autres alphabets ([détail](audit_longueur_maniere_de_parler_20261203.md#défaut-trouvé--caractères-dautres-alphabets-en-fin-de-réplique)).
- Fiches : quatre retouches du lot 5 faites ; retouche du crescendo et deux fautes non faites.
- `LLM_MAX_TOKENS` : 700 sur sandbox-ulrich, 360 ailleurs. Production sur l'ancienne « situation actuelle »
  (mort de Peter mal datée). Retour de Romed sur les souvenirs : non reçu.

## Objectif

1. Établir d'où viennent les fragments étrangers : le trajet en direct les prononce-t-il (flux, découpe en phrases,
   voix) ? fournisseur, température, plafond ? Sans appel payant d'abord ; annoncer le coût avant tout rejeu.
2. Proposer puis, avec accord, appliquer un correctif qui n'enlève rien de légitime (prénoms, mots allemands, anglais
   et espagnols, ponctuation), avec tests sur les quatre cas.
3. Ne donner à Ulrich que la prochaine action humaine (écoute sur le site publié, recette de
   `plan_crescendo_parole.md`).

Hors de ce lot, seulement sur décision d'Ulrich : refrain de la cuisine (formulation des fiches ou de « Situation
actuelle », écrite dans Notion) ; resynchronisation de la production ; `LLM_MAX_TOKENS` 700 ailleurs ; repli
« 1-2 phrases » du juge (`evalJudgePipeline.ts`) ; texte inutilisé « Style de réponse » (`settingsService.ts`) ;
palier « confiance » à rejouer avec le Game Master.

## Limites

Données sandbox seulement ; production, publication et redéploiement seulement avec accord ; aucune migration sans
accord ; Base Caractères et prompts Notion en lecture seule ; coût annoncé avant tout appel payant ; aucun accès au
Trousseau ; GitHub par la voie directe d'AGENTS.md ; Gami DigiDouble exclu ; préserver le fichier non suivi
`docs/prompt_reprise_ci_fiabilite_tous_projets.md` du checkout canonique.

## Validations et livraison

`npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI `regression-gates` sur le HEAD exact ;
fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head
SHA_COMPLET --merge` (branche locale du même nom que la tête de PR). Mettre à jour STORY, CHANGELOG,
docs/etat_courant.md et la feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même
obligation ; sinon le dire explicitement.

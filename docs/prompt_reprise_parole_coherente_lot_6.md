# Prompt de reprise — parole cohérente : recette, mesures, écoute (lot 6)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français).

Lire CLAUDE.md, AGENTS.md (invariants expérience et parole), docs/etat_courant.md, `git status`, les six derniers
commits de main, le début du CHANGELOG, puis la section 6 de `docs/audit_longueur_maniere_de_parler_20261203.md`.

## État vérifié (3 décembre 2026, à revérifier)

- Lot 5 : code S1 sur main (PR « parole cohérente »), publié ; rien écouté, aucun avant/après, aucun appel payant.
- `LLM_MAX_TOKENS` : 700 sur sandbox-ulrich ; 360 sur prod, sandbox-romed, sandbox-benoit, sandbox-julien
  (plafond 96 mots) ; relire la valeur avant de conclure.
- Fiches Notion : quatre retouches (tableau de la section 6) à faire par Ulrich ou Romed ; vérifier en lecture
  seule lesquelles le sont, puis la synchronisation de la sandbox.
- Décision d'Ulrich : publier avant les tests de Benoît (4 et 6 décembre). La publication touche le site publié,
  donc `prod` ; elle demande son accord explicite après une écoute rapide. Environnement des testeurs à confirmer.
- Tâche Bible des réponses : phrases changées signalées en commentaire. Retour de Romed sur les souvenirs : non reçu.

- 3 décembre : retouches Notion faites. Une resynchro avait vidé la situation actuelle des sandbox (réparé) ;
  `sync-notion` corrigée et redéployée, resynchro vérifiée ([détail](synchro_notion_sans_effacement.md)). Le texte
  « situation actuelle » régénéré mélange les personnes : traité par le point suivant.
- 3 décembre, situation actuelle : champ Notion « Situation actuelle » copié mot pour mot
  ([textes](plan_situation_actuelle.md)). Vérifier le redéploiement de `sync-notion` et le texte de sandbox-ulrich ;
  écouter si les personnages parlent trop tôt des morts. Production sur l'ancien texte (mort de Peter mal datée) :
  à resynchroniser seulement avec accord. Retouche « récit seulement une fois la confiance installée » non appliquée
  au 3 décembre.
- Site publié vérifié le 3 décembre : `3fa90905` (lot 5 et crescendo compris).

- 3 décembre, crescendo de la parole sur main ([plan](plan_crescendo_parole.md)) : la longueur dépend maintenant du
  palier du tour ; mesurer par palier et écouter la recette du plan.

## Objectif

1. Première action : vérifier les retouches et la publication, et ne donner à Ulrich que la prochaine action humaine.
2. Mesurer avant/après sur les mêmes tours (référence : Max, 101 répliques, médiane 52 mots, 48 quand le joueur dit
   six mots ou moins, 4 répliques de quinze mots ou moins ; Emma, médiane 57) : médiane, part des répliques
   courtes, répliques longues et leur durée de voix, images répétées (dont la porte), réponse au propos de la
   personne. Risques à surveiller : retour des réponses sèches sans prise (lot R1), dérive vers le décor (G1),
   monologues. Annoncer le coût et attendre l'accord avant tout appel payant.
3. Écoute d'Ulrich et de Romed ; revoir la ligne des souvenirs avec le retour de Romed.
4. Seulement sur décision d'Ulrich : `LLM_MAX_TOKENS` 700 sur d'autres environnements ; repli « 1-2 phrases » du
   juge (`evalJudgePipeline.ts`) ; texte inutilisé « Style de réponse » (`settingsService.ts`).

## Limites

Sandbox seulement ; production et publication seulement avec accord ; aucune migration sans accord ; Base
Caractères et prompts Notion en lecture seule ; aucun seuil chiffré contre la dérive ni injonction contraire entre
code et fiches ; phrase fixe changée signalée dans la tâche Bible des réponses ; Gami DigiDouble exclu.

## Validations et livraison

Si du code change : `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery`, CI
`regression-gates` sur le HEAD exact ; fusion par `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA_COMPLET --merge` (branche locale du même nom que la tête de PR).
Mettre à jour STORY, CHANGELOG, docs/etat_courant.md et la feuille de route.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même
obligation ; sinon le dire explicitement.

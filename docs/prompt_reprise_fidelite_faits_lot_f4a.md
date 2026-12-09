# Prompt de reprise — F4a : proposition de registre de faits pour Max et Emma (documentation, aucun code)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote
`https://github.com/memoways/ava-proto1`, en français). Un seul lot, puis stop.

Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main et le début du
CHANGELOG, puis `docs/plan_fidelite_faits.md` (lot F4, exécutions F1 et F2),
`docs/eval/fidelite_faits_f1_20261209.md`, `docs/eval/fidelite_faits_f2_confirmation_20261209.md` et
`docs/eval/faits_romed_20261208.json`.

## État vérifié (9 décembre 2026, à revérifier contre origin/main)

- F1 livré (`npm run eval:facts`, registre de 18 questions). F2 **non confirmé** : cumul a 22/48, d 14/48,
  p ≈ 0,14 ; aucun code, F2 reporté après la campagne ; température inchangée (1,4).
- Les erreurs qui résistent à toutes les variantes viennent de trous dans les sources : l'homme devant le chalet
  « armé » (tours 14, 15 : aucune source ne dit qu'il ne l'était pas), Philippe tué « dans la cuisine de l'hôtel »
  (tour 9 : le joueur affirme le faux), Anne et Louise venues d'elles-mêmes après le départ de Max (tours 17, 18),
  Lise et non Peter sous l'abri, Peter mort tué par Agotha (tour 25), Mona absente du chalet.
- Campagne de tests du 11 au 26 décembre : rien d'ajouté au moteur pendant la fenêtre.

## Objectif (documentation seulement)

1. Rédiger `docs/registre_faits_max_emma_proposition.md` : pour Max puis Emma, au plus ≈ 1 500 caractères chacun,
   une ligne par fait (qui, quoi, où, et ce qui n'est **pas** arrivé), écrite à la deuxième personne pour le champ
   « Ce que tu sais aujourd'hui ». Chaque ligne porte en note sa source citée mot pour mot (champ de la fiche ou
   code de souvenir), vérifiée par lecture de la fiche et des souvenirs (`npm run eval:facts -- --check` pour le
   registre existant ; même vérification mot pour mot pour toute nouvelle citation).
2. **Aucune invention** : un fait sans source (par exemple « l'homme devant le chalet n'était pas armé ») va dans
   une section « Questions à Romed », jamais dans le texte proposé.
3. Signaler les doublons et contradictions avec le paragraphe « Ce qui est vrai aujourd'hui » de chaque fiche
   (Romed les retire lui-même).
4. Ajouter au registre `docs/eval/faits_romed_20261208.json` les questions manquantes que le F2 a montrées
   (Lise sous l'abri, mort de Peter), citations vérifiées par `--check`. Aucun rejeu payant dans ce lot.
5. Préparer, sans le coder, le lot F4b (après validation de Romed et après la campagne sauf décision d'Ulrich) :
   bloc en tête et rappelé en fin de prompt, transmis au Game Master, banc F1 a/b/c/d puis comparaison.

## Limites

- **Base Caractères Notion en lecture seule, interdiction formelle** : lire les fiches, ne rien y écrire. Romed
  valide et colle le texte lui-même. Seule la tâche « Debugs suite tests Romed » (`43062322e595806f90e8e3802b9e670e`,
  Gamilab vérifié par `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) reçoit un compte rendu, avec le lien du document.
- Aucun code dans `src/` ni `supabase/`, aucun réglage, aucune migration, aucune publication, aucun appel payant.
- Aucun accès au Trousseau ; GitHub par la voie directe d'AGENTS.md (`gh` et la garde via
  `~/CodeProjects/_shared/scripts/github-delivery-exec`) ; Gami DigiDouble exclu ; un seul agent actif sur Ava.

## Validations et livraison

- `npm run test:quality` et `npm run test:delivery` (pas d'e2e si `src/` ne change pas).
- Branche du lot, commit, push, PR, CI `regression-gates` verte sur le HEAD exact, garde
  `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `github-delivery-exec`, nettoyage de notre
  branche ; `docs/etat_courant.md`, CHANGELOG et `docs/plan_fidelite_faits.md` à jour dans la branche.

## Clôture

Compte rendu : fait, vérifié, restant, SHA final de main, publication non faite, questions ouvertes à Romed. Puis
le prompt de reprise suivant (F4b), précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de
le lancer, comment), avec cette même obligation ; ou dire qu'il n'en reste pas.

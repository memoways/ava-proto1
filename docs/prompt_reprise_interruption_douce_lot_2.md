# Prompt de reprise — Interruption douce, lot 2 (recette d'écoute, puis creux dans le mot si utile)

À copier dans un nouveau chat Ava (dépôt `/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`, en français). Tâche Notion : [Réduire la latence conversationnelle AVA](https://app.notion.com/p/18662322e59582878b6381b14558d632) (Gamilab). Lire CLAUDE.md, AGENTS.md, `docs/etat_courant.md`, `git status`, les six derniers commits de main, le début du CHANGELOG, puis ce fichier et [lot 1](prompt_reprise_interruption_douce_lot_1.md).

## État livré au lot 1 (à revérifier sur main)

Réglage `softInterruptMs` (0 = arrêt net, défaut). `interruptCharacter` (`IndexPRD4.tsx`) appelle `responseOutputRef.current.softInterrupt(ms)` avant les abort ; `LocalTTSOutput` ignore alors l'abort du tour ; `TTSQueue.softStop(maxMs, fadeMs)` abandonne les segments non commencés, laisse finir la phrase en cours (frontière = fin de segment, car `chunkTextForTTS` coupe par phrase) et la coupe au plafond par `fadeOutAndCancel` (PCM : gain ; MP3 progressif : volume ; autres : coupure nette). Reçu : `heardPrefix` ; statut `interrupted`. Raccrochage et `interrupt()` immédiats. Non fait : creux d'énergie dans le mot, Gradium incrémental (stratégie acoustique réversible, hors lot), écoute réelle.

## Objectif du lot 2

1. Recette d'écoute avec Ulrich (sandbox-ulrich, réglage 2000) sur ordinateur et iPhone : la phrase finie sonne-t-elle juste ? plafond trop long ? la parole du joueur pendant la queue est-elle comprise (écho) ? Décider du plafond et d'une éventuelle activation par défaut.
2. Seulement si l'écoute le demande : frontière au creux d'énergie dans le PCM (mot) quand la phrase restante dépasse le plafond ; vérifier d'abord si ElevenLabs fournit des repères temporels (`with-timestamps`) compatibles avec le flux PCM utilisé.
3. Seulement si l'écho est constaté : retirer du texte du joueur les mots de la queue (`discardedPrefixRef`).

## Limites d'autorisation

Sandbox uniquement, production non publiée, aucun appel payant sans annoncer le coût (une session de voix réelle coûte du TTS ElevenLabs), Base Caractères Notion en lecture seule, Gami DigiDouble exclu, aucune migration attendue.

## Validations

Tests ajoutés pour tout changement ; `npm run typecheck`, lint, `npm run test:quality`, `npm run test:delivery` ; CI de PR avec `regression-gates` (`PeriodCostLines.test.tsx` peut échouer localement sur « 1'500 », la CI fait foi).

## Livraison

Branche de lot depuis main à jour, commit, push, PR, puis `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` (branche locale du même nom que la tête de PR). Vérifier arbre et parent, supprimer notre branche, synchroniser en local et sur Lovable, mettre à jour `docs/etat_courant.md` et le CHANGELOG.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un travail identifié, écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

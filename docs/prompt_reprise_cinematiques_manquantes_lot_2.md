# Reprise — cinématiques manquantes, lot 2 : les cinématiques abandonnées au chargement

Ava Proto 1 (`/Users/ulrich/CodeProjects/memoways/ava-proto1`). Lire `AGENTS.md`, `docs/etat_courant.md`, `git status`, les six
derniers commits de `origin/main` et la section « Lot 6 » de `docs/constat_moment_raconte_images_20261217.md`.

## État vérifié au départ

Lot 1 (31 décembre 2026) livré sur main : références « aujourd'hui » et « permanent » ; repli `TOLD_MOMENT_FALLBACK` éteint
partout. Publication à vérifier avant de conclure quoi que ce soit sur les appels en ligne.

## Objectif

Une cinématique choisie mais lente à charger est abandonnée après 2,5 s (`overlay_start_deadline`, `startMissing: "media"`,
`src/services/cinematicPrewarm.ts` et `cinematicTransition.ts`). La montrer plus souvent sans la décaler de ce qui est dit.

## Faire

1. Mesurer d'abord, en lecture seule, sur les appels enregistrés : combien d'abandons, sur quel appareil, avec ou sans « Préparer
   les vidéos à l'avance » (`PRELOAD`), et combien de temps il manquait.
2. Proposer en quelques lignes une ou deux corrections (préparation plus tôt, délai, arrivée au tour suivant), avec leur prix.
   Commencer par ce qui existe déjà en réglage : un réglage d'admin ne demande pas de code.
3. Coder seulement la correction retenue par Ulrich, sur une branche de lot.

## Limites

Ne pas casser : choix et attente des extraits, `UNSEEN_BALANCE`, espacement, jamais deux fois la même vidéo, journal des décisions
vidéo, liste « Moments racontés sans image ». Aucune écriture dans la base Notion des personnages, aucun réglage de production
changé, publication en production seulement sur accord d'Ulrich.

## Vérifier et livrer

Tests sous Node 22 (`mise exec node@22 --`), relecture par un sous-agent neuf, livraison selon `AGENTS.md` (PR, CI, `ship-pr.mjs`).
Première action : la mesure de l'étape 1. Clore par un prompt de reprise autonome, précédé de son explication (ce qu'il fait,
pourquoi et enjeu, quand, avant de le lancer, comment), ou dire qu'aucun lot ne suit.

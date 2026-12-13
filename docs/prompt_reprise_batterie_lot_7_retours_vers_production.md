# Reprise — batterie de cinématiques, lot 7 : de la page Retours à la production

Dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier `git status`, branches et PR ouvertes), réalise **le
lot 7, et seulement lui**. Réponds en français simple. Lis `docs/plan_batterie_cinematiques.md` (§ 4, § 5, « Lot 6 » et
la ligne 7 du § 6).

## Objectif

Sur la page Retours, « Envoyer à la production » crée ou complète une ligne de « Plans cinématiques » ; la page montre
l'état du plan et la version à retester. Preuve : un retour réel devenu plan.

## Acquis

- Lots 1 à 6 faits. J-1.08 est en ligne et a joué dans un appel sandbox (session `9b5868ec`).
- **Pas d'état « En test »** et pas de protection en plus : décision d'Ulrich du 13 décembre. Ne pas le reproposer.
- Aujourd'hui la page Retours n'écrit pas dans Notion : « Préparer » télécharge une fiche Markdown
  (`productionSheet`, `src/services/cinematicFeedbackActions.ts`).
- La `sync-notion` en service est en retard sur `main` (durée, jour, lieu, ambiance non copiés) : à signaler, sans la
  redéployer sans accord.

## Étapes

1. Lire sans rien écrire : page Retours, `cinematicFeedbackActions`, `cinematicFeedbackBoard`, schéma de « Plans ».
2. Proposer en quelques lignes la solution la plus simple qui tient l'objectif, puis attendre l'accord avant d'écrire
   dans Notion ou de redéployer une fonction.
3. Code, tests, preuve.

## Limites

Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`). Base Caractères en lecture seule. « Commentaire
humain » seulement sur demande. Aucune publication de l'application sans autorisation. Aucun Trousseau. Faire simple :
rien au-delà de ce que l'objectif demande.

## Livraison

Selon CLAUDE.md et AGENTS.md (`npm run test:quality`, `npm run test:delivery`, PR, garde `ship-pr` via
`github-delivery-exec`, vérification sur `origin/main`, synchronisation). Puis s'arrêter et donner le prompt de reprise
suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
la même obligation pour le lot suivant.

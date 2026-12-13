# Reprise — batterie de cinématiques, lot 8 : envoi automatique des essais

Dans `~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier `git status`, branches et PR ouvertes, préserver la
PR #24 ; vérifier qu'aucun autre agent ne fait déjà ce lot), réalise **le lot 8, et seulement lui**. Réponds en
français simple. Lis `docs/plan_batterie_cinematiques.md` (§ 4, § 5, § 6 bis et la ligne 8 du § 6).

## Objectif

Bouton Notion « Envoyer » → fonction serveur → service retenu → vidéo copiée dans l'essai ; puis envoi en lot avec un
plafond. Preuve : un essai envoyé depuis Notion, puis un lot de 5 sous plafond.

## Acquis

- Lots 1 à 7 faits. La page Retours crée ou complète un plan (`cinematic-plans`, déployée le 13 décembre, application
  non publiée). Plan « hôtel » créé, « À préparer ».
- Services : les abonnements existants (Magnific, Higgsfield, Runway, Grok), pas de fal.ai. Seedance > Grok > Kling.

## Étapes

1. Lire sans rien écrire ni dépenser : quels services acceptent un envoi depuis un serveur avec les abonnements actuels,
   ce qu'il faut comme clé, ce que coûte un essai.
2. Proposer la solution la plus simple (ou dire qu'elle ne vaut pas la peine), puis attendre l'accord.
3. Code, tests, preuve.

## Limites

Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`). Base Caractères en lecture seule. Aucun secret, aucun
envoi payant, aucune écriture dans Notion ni redéploiement sans accord ; un devis avant tout envoi. Aucune publication.
Aucun Trousseau.

## Livraison

Selon CLAUDE.md et AGENTS.md (`npm run test:quality`, `npm run test:delivery`, PR, garde `ship-pr` via
`github-delivery-exec`, vérification sur `origin/main`, synchronisation). Puis s'arrêter et donner le prompt de reprise
suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
la même obligation pour le lot suivant.

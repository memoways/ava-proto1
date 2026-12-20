# Reprise — fins de réplique parasites, vérification après publication

## État vérifié (20 décembre 2026)

- Correction livrée sur main (voir CHANGELOG « Fins de réplique parasites » et
  [constat](plan_fins_de_replique_parasites.md)) : `stripTrailingGarble` retire aussi un mot en minuscule après
  « . » et une espace, et un « mot » avec « _ », en toute fin de réplique. Tests et corpus réel : 9 parasites retirés
  sur 3398 réponses, aucune réplique légitime touchée.
- **Non publiée** au moment de la livraison GitHub : la publication Lovable demande l'accord d'Ulrich.

## Ce qui reste

1. Publication Lovable (Ulrich seul décide).
2. Une semaine après : lancer la requête de surveillance du constat (MCP Lovable Ava
   `1265958d-b74e-40f2-917d-182fe05163fc`, lecture seule) à partir de la date de publication. Attendu : aucune fin
   parasite. Une fin parasite d'une autre forme (majuscule, plusieurs mots, terminée par un point simple) : la
   montrer à Ulrich avec la session et le tour avant toute règle nouvelle.
3. Recette humaine : écoute d'appels réels ; aucune garantie tant que personne n'a écouté.

## Invariants

- Aucun réglage, consigne ni fiche modifié ; Base Caractères en lecture seule.
- Ne jamais toucher `[END_CALL]`, « Je… », « Mais... », ni une phrase après une question.
- Livraison selon AGENTS.md (PR, CI verte, garde `ship-pr.mjs`) si du code change.
- À la clôture : livrer le prompt de reprise suivant, ou dire explicitement qu'aucun lot ne suit.

## Première action

Demander la date de publication Lovable (ou lire `data-commit-sha` du site publié) puis lancer la requête de
surveillance depuis cette date.

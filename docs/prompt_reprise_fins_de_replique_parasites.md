# Reprise — fins de réplique parasites, vérification après la deuxième correction

## État vérifié (27 décembre 2026)

- Première correction publiée le 20 décembre (`bea87948`). Contrôle du 27 : 2 fins parasites sur 547 réponses
  (`ce019fea` tour 11, `e38cd277` tour 8), formes non couvertes ; détail dans le
  [constat](plan_fins_de_replique_parasites.md#contrôle-après-publication-et-deuxième-correction-27-décembre-2026).
- Deuxième correction livrée sur main (CHANGELOG « Fins de réplique parasites, deuxième correction ») : un mot à
  lettres non latines même mêlé de latin ; en français, un mot en minuscule après « … » avec `sch`, `ck`, `tz`, `ß`,
  `ä`, `ö`, `å`, `ø` ou `ñ`. Corpus réel : 10 parasites retirés sur 3949 réponses, aucune réplique légitime touchée.
- **Non publiée** au moment de la livraison GitHub : la publication Lovable demande l'accord d'Ulrich.

## Ce qui reste

1. Publication Lovable (Ulrich seul décide). Relire ensuite `data-commit-sha` sur www.experience.ou-est-ava.com.
2. Une semaine après la publication : requête de surveillance du constat (MCP Lovable Ava
   `1265958d-b74e-40f2-917d-182fe05163fc`, lecture seule) depuis la date de publication, plus la requête des lettres
   non latines. Attendu : aucune fin parasite. Toute forme nouvelle (dont « Jiova ») : la montrer à Ulrich avec la
   session et le tour avant toute règle nouvelle.
3. Recette humaine : écoute d'appels réels ; aucune garantie tant que personne n'a écouté.

## Invariants

- Aucun réglage, consigne ni fiche modifié ; Base Caractères en lecture seule.
- Ne jamais toucher `[END_CALL]`, « Je… », « Mais... », « … voilà. », « … Lise. », ni une phrase après une question.
- Livraison selon AGENTS.md (PR, CI verte, garde `ship-pr.mjs`) si du code change.
- À la clôture : livrer le prompt de reprise suivant, ou dire explicitement qu'aucun lot ne suit.

## Première action

Lire `data-commit-sha` du site publié pour connaître la date de publication, puis lancer les deux requêtes de
surveillance depuis cette date.

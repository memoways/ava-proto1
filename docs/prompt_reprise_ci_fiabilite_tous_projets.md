# Prompt de reprise — Fiabiliser la CI et la finalisation GitHub pour tous les projets et tous les agents

À copier dans un nouveau chat (Claude Code, Codex ou Cursor), en français. Point de départ : dépôt Ava (`/Users/ulrich/CodeProjects/memoways/ava-proto1`, remote `https://github.com/memoways/ava-proto1`), puis extension aux autres dépôts sous `~/CodeProjects`. Lire `~/.claude/CLAUDE.md` ou l'équivalent de l'agent, le `CLAUDE.md`/`AGENTS.md` du dépôt, `~/CodeProjects/_shared/agent-context/14-ci-github-actions.md` (obligatoire avant toute modification de workflow) et `12-task-closeout-handoff.md`, puis ce fichier.

## Pourquoi (Ulrich, 2 décembre 2026)

La finalisation d'un lot (CI, relance, fusion par la garde, nettoyage) fait perdre beaucoup de temps et d'énergie, tous agents et tous projets confondus. Objectif : régler les causes une fois pour toutes, pas contourner à chaque lot.

## Constats vérifiés (PR #368 d'Ava, run 46904113790)

1. **Installation Playwright qui se bloque elle-même.** `.github/workflows/core-experience-quality.yml` lance `npx playwright install --with-deps chromium firefox webkit` dans une boucle de 3 essais, `timeout 300`. Le premier essai atteint le timeout et laisse son `apt-get` vivant ; les essais 2 et 3 échouent sur `Could not get lock /var/lib/dpkg/lock-frontend` (shards e2e 1 et 4). Le job suivant n'a jamais lancé un seul test. Déjà vu au run 46245459624.
2. **`regression-gates` échoue (2 s) dès qu'un shard e2e échoue**, sans distinguer une panne d'infrastructure d'une régression.
3. **Le jeton de l'App GitHub `ulrich-local-git-ship` n'a pas `actions: write`** : `gh run rerun --failed` répond « Resource not accessible by integration ». Contournement actuel : un commit vide, qui change le HEAD et relance toute la CI.
4. **`gh pr create` affiche un long message d'abonnement aux événements** qui noie la sortie ; l'attente des checks se fait par boucles de `gh pr checks`, limitées par le délai de 120 s des commandes.
5. Les refus de la garde `ship-pr.mjs` (branche locale de nom différent de la tête de PR, HEAD attendu) coûtent des allers-retours.

## Objectifs (dans cet ordre)

1. **Inventaire, lecture seule.** Lister les dépôts sous `~/CodeProjects` qui ont `.github/workflows/`, leurs étapes d'installation (Playwright, apt, caches), les derniers runs en échec (`gh run list --status failure`, via `~/CodeProjects/_shared/scripts/github-delivery-exec`), et classer chaque échec : infrastructure, flaky, régression réelle. Ne rien modifier à ce stade.
2. **Workflow Playwright robuste, réutilisable.** Proposer un composite action ou un workflow réutilisable partagé (dépôt `_shared` ou un dépôt dédié de l'organisation) qui : met en cache `~/.cache/ms-playwright` (clé : version de Playwright) ; sépare les dépendances système (`playwright install-deps`) des navigateurs ; tue l'`apt-get` bloqué avant tout retry (ou attend le verrou avec `DPkg::Lock::Timeout=300`) ; n'installe que les navigateurs réellement utilisés par `playwright.config.ts` ; garde le miroir `archive.ubuntu.com` déjà introduit. Appliquer d'abord à Ava, mesurer le gain de durée, puis aux autres dépôts concernés.
3. **Distinguer panne d'infrastructure et régression.** Faire échouer l'installation avec un statut ou une annotation explicite (« infra ») et, si la politique du dépôt le permet, un nouvel essai automatique du job d'installation seulement. Ne pas affaiblir `regression-gates` : il reste rouge tant qu'un test n'a pas tourné et réussi.
4. **Relance sans commit vide.** Proposer à Ulrich d'ajouter `actions: write` à l'App `ulrich-local-git-ship` (réglage de permissions : **décision et action d'Ulrich**, ne jamais le faire à sa place ni demander un déverrouillage de Trousseau ; indiquer l'URL de la page de l'App dans l'organisation). En attendant, documenter la voie de secours (commit vide) dans `_shared/agent-context/14-ci-github-actions.md`.
5. **Finalisation en une commande.** Étendre ou envelopper `.github/scripts/ship-pr.mjs` et le lanceur `git-ship` pour : créer la PR en sortie courte (URL et numéro seulement), attendre les checks en arrière-plan avec sortie compacte (un tableau final, pas de boucles manuelles), lancer la fusion sur le HEAD exact, vérifier l'arbre, supprimer la branche de lot, synchroniser main. Garder la garde existante (CI verte sur le HEAD exact, arbre/parent après squash). Valable pour Claude Code, Codex et Cursor : un seul script dans `_shared/scripts/`, appelé de la même façon par les trois.
6. **Documenter pour tous les agents** : mettre à jour `_shared/agent-context/14-ci-github-actions.md` et les adaptateurs (`~/.claude/CLAUDE.md`, préférences Codex, règles Cursor) avec la procédure courte « finaliser un lot », les pannes connues et leur remède.

## Limites d'autorisation

Un lot de travail = une branche, une PR, par dépôt touché ; commencer par Ava, puis les autres dépôts un par un (un lot par dépôt si le périmètre est grand, avec reprise). Modifier un fichier de `.github/workflows/` demande `GIT_SHIP_WORKFLOWS_WRITE=1` pour le push (voir l'adaptateur) : sans demander à Ulrich de changer les permissions de l'App. Aucun secret en clair, aucun accès au Trousseau, aucune réauthentification personnelle. Les permissions de l'App GitHub et tout changement d'organisation restent à Ulrich. Production, bases et migrations hors périmètre. Gami DigiDouble exclu. Base Caractères Notion d'Ava en lecture seule.

## Validations

Pour chaque workflow modifié : lecture de `14-ci-github-actions.md`, validation syntaxique (par exemple `actionlint` si disponible, sinon relecture), un run réel sur PR avec le HEAD exact, durée avant/après, et au moins un échec d'installation simulé ou rejoué pour prouver que le retry ne se bloque plus. Tests de la garde : `npm run test:delivery` (Ava) et les tests du nouveau script.

## Livraison

Branche de lot depuis main à jour, commit, push, PR, puis la garde du dépôt (`node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via `~/CodeProjects/_shared/scripts/github-delivery-exec`, branche locale du même nom que la tête de PR). Vérifier l'arbre, nettoyer la branche, synchroniser le checkout, mettre à jour `docs/etat_courant.md` et le CHANGELOG d'Ava.

## Clôture obligatoire

Un seul lot, puis stop. S'il reste un dépôt ou une étape (par exemple les dépôts non encore traités, ou l'ajout de `actions: write` par Ulrich), écrire le prompt du lot suivant avec cette même obligation ; sinon le dire.

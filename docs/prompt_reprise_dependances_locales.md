# Reprise : dépendances locales en retard (HeyGen), petit lot

**Lot réalisé le 19 décembre 2026, rien à relancer.** Résultat :
- Checkout principal : trois écarts avant, zéro après `npm ci` ; `package.json` et `package-lock.json` inchangés ; `typecheck` vert.
- Hypothèse confirmée sur la copie ouverte par l'app pour ce lot, avant réparation : `node_modules` daté du 25 novembre comme celui du
  principal (dossier distinct), mêmes trois écarts. Le mécanisme de copie lui-même n'est pas documenté.
- Contrôle ajouté : `scripts/check-local-deps.mjs` (`npm run check:deps`), testé par `test:delivery`.
- Anciennes copies, laissées telles quelles : 311 ont le SDK 0.0.19, 22 le 0.0.23. Avant de reprendre du travail dans l'une d'elles,
  la mettre à jour puis y lancer `npm ci`.
- `bun.lockb` (janvier 2025) : signalé, non supprimé.

Ce qui suit est le brief d'origine.

Projet Ava (dépôt memoways/ava-proto1). Répare les dépendances locales en retard et empêche que cela revienne, et seulement ce lot.

À lire d'abord : CLAUDE.md, AGENTS.md (« Dossier unique », « Livraison »), `docs/etat_courant.md`.

## État vérifié le 19 décembre 2026

- Symptôme : `npm run typecheck` échoue en local sur `src/services/streamingAvatar/providers/heygen.ts` (`autoStart` inconnu). La CI est
  verte : elle fait `npm ci` à chaque run. **Le code est bon, ne pas le modifier.**
- Cause : la PR 535 (`d46ccec8`, 15 décembre) a fait passer le SDK à 0.0.23, mais le `node_modules` du checkout principal date du
  25 novembre. Trois paquets installés ne suivent pas `package-lock.json`, aucun ne manque :
  - `@heygen/liveavatar-web-sdk` 0.0.19, attendu 0.0.23 ;
  - `livekit-client` 2.15.7, attendu 2.26.3 ;
  - `@livekit/protocol` 1.39.3, attendu 1.56.0.
- Pourquoi cela revient : les copies de travail ouvertes par l'app (`.claude/worktrees/`) ont, pour la plupart, la même version en retard
  que le checkout principal. Hypothèse à confirmer : elles reçoivent une copie de son `node_modules`. Rien ne signale l'écart.
- Remède vérifié dans une copie de travail le 19 décembre : `npm ci` (10 s) ramène les écarts à zéro et `npm run test:quality` passe.
- `bun.lock` est à jour. `bun.lockb` date de janvier 2025 : signaler, ne pas supprimer.

## À faire, dans cet ordre

1. Vérifier qu'aucun banc, serveur ou test d'une autre session n'utilise le checkout principal ; sinon attendre.
2. Refaire la mesure (versions installées contre `package-lock.json`), puis `npm ci` dans le checkout principal. `package.json` et
   `package-lock.json` doivent rester identiques.
3. Prouver la réparation : zéro écart, `npm run typecheck` vert, sans toucher à `heygen.ts`.
4. Confirmer ou écarter l'hypothèse de la copie avec une nouvelle copie ouverte par l'app, jamais créée à la main.
5. Ajouter un contrôle court : un script qui compare les versions installées au fichier de verrouillage, sans réseau, et affiche la
   commande à lancer. Le placer au début de `test:quality`, avec un test. Il signale seulement : il n'installe rien. Vérifier que la CI
   reste verte et que les paquets facultatifs d'un autre système ne déclenchent pas d'alerte.
6. Une ligne dans AGENTS.md : après une mise à jour de dépendance fusionnée, lancer `npm ci` dans le checkout principal.

## Limites

Aucune montée de version. Aucun changement de code d'Ava, de réglage, de production ni d'Edge Function. Ne pas réinstaller ni supprimer
les anciennes copies de travail : les signaler. Une seule demande à la fois à Ulrich.

## Livraison

Selon CLAUDE.md et AGENTS.md : `npm run test:quality` et `npm run test:delivery` verts, PR, CI verte sur le HEAD exact, fusion par
`ship-pr.mjs`, SHA vérifié sur main, CHANGELOG et `docs/etat_courant.md` à jour. Finir par le prompt de reprise du lot suivant s'il y en a
un, précédé de son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment), avec cette même obligation ; sinon le dire.
Un seul lot, puis arrêt.

# Prompt de reprise : lot 21, les souvenirs envoyés suivent le jour demandé

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1, après le lot 20.

```
Lis docs/prompt_reprise_chronologie_souvenirs_lot_21.md et docs/constat_extraits_reprise_et_chronologie_20261210.md
(section 3), puis réalise ce lot, et seulement ce lot : quand le joueur demande ce qui s'est passé un jour précis,
le personnage reçoit les souvenirs de ce jour, et garde ce jour tant que le récit continue.

État au 10 décembre 2026 : à « comment ça se fait que tu avais un fusil » puis « il s'est passé quoi, raconte-moi »
(session 215eba71-d872-4026-8fc7-ad910588c5db, tours 4 et 5), la recherche envoie max:J-3.08 (il y a trois jours) et
Max le raconte comme la suite d'hier ; même dérive sur l'appel f014f1db. Deux scènes proches : Max arrive en courant
devant le chalet et trouve une arme braquée, il y a trois jours (J-3.07, J-3.08) et hier (J-1.06). La recherche est
sémantique seulement ; chaque souvenir a pourtant un code de jour (J-1 = hier, J-3 = il y a trois jours,
« aujourd'hui.NN ») lu par src/services/memoryReferences.ts.

Le lot 20 (réglages d'extraits et de vidéos relus à la reprise) est livré ; son appel réel de vérification est à
confirmer avec Ulrich. Vérifier data-commit-sha publié avant d'interpréter un appel.

Règle de démarrage : diagnostiquer d'abord, en lecture seule (src/services/ragService.ts, ragQueryFusion.ts,
souvenirPrefetch.ts, rewrite-query, où les souvenirs sont choisis et coupés). Puis m'expliquer la règle proposée en
langage simple avec un exemple, ce qui est réglable et ce qui est figé. Coder après mon accord.

Piste à évaluer (pas imposée) : lire un ancrage de jour déterministe dans la question (« hier », « avant-hier »,
« il y a trois jours », « le premier jour », mots dans src/services/lexicon pour fr, en, de) ; une relance sans
nouveau jour (« raconte-moi », « et puis après ») garde l'ancrage du récit en cours ; les souvenirs d'un autre jour
passent après ceux du jour demandé, ou sont retirés s'il en reste assez. Sans ancrage : rien ne change. Mesurer sur
les vraies questions déjà relevées (constat du lot 5) avant de choisir entre « passer après » et « retirer ».

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Données en lecture par le MCP Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc.

Limites : Base Caractères Notion et Vidéos AVA en lecture seule ; aucun texte de personnage écrit par l'application
(une consigne aux personnages se propose à Ulrich pour Notion) ; aucune Edge Function, migration ou réglage admin
changé sans accord ; rejeu payant seulement avec mon accord ; pas de latence ajoutée avant le premier son.

Validations : tests sur les cas des sessions 215eba71 et f014f1db ; npm run test:quality, test:delivery,
test:e2e:prepush ; puis un appel réel d'Ulrich : « raconte-moi ce qui s'est passé hier devant le chalet », puis
deux relances.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md et docs/etat_courant.md.

À la clôture : un lot puis stop, avec le prompt de reprise suivant précédé de son explication en langage simple.
```

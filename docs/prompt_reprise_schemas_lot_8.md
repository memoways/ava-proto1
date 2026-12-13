# Reprise — schémas techniques et architecture, après relecture (lot 8, facultatif)

À lancer seulement quand Ulrich a relu les onglets « En clair » et noté ses remarques.

```text
Reprise — schémas d'architecture Ava, correctifs après ma relecture (lot facultatif, après le plan terminé).
Dans ~/CodeProjects/memoways/ava-proto1, lis docs/plan_schemas_architecture_notion.md (section « Fait ») et
docs/schemas/README.md. Vérifie main à jour, git status, les branches, les PR ouvertes et si une autre conversation
travaille sur Ava. Réponds en français simple.

État : hub et 8 sous-pages Notion remplis (lots 1 à 7), vérifiés au plus tard sur main ef3c9eb5 (pages 2 à 6 : SHA
plus ancien, code décrit inchangé à cette date). Hub : 43562322e595804e95c8e61f8cbcd33d, workspace Gamilab
7e1a9a09-09cb-4deb-a306-83a29b831bc2 (à vérifier par get-self).

Mes remarques : [à coller ici, page par page].

Périmètre : corriger seulement ces remarques, dans docs/schemas/ (générateurs, html, mmd) puis dans Notion.
Contre-vérifier chaque fait dans le code avant de changer un SHA. Aucun texte sous 11 px à 510 px de large.
Limites : écrire seulement dans le hub et ses sous-pages ; base Caractères, Supabase et PostHog en lecture seule ;
aucun code applicatif, migration, publication, appel LLM payant ni accès au Trousseau ; pas de traduction anglaise.

Validations et livraison : npm run test:quality et test:delivery, une PR, garde ship-pr.mjs via
github-delivery-exec, vérification d'origin/main, synchronisation, etat_courant et CHANGELOG. Puis dis ce qui reste ;
s'il reste un travail identifié, donne son prompt de reprise précédé de son explication simple. Le lot suivant porte
la même obligation.
```

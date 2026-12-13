# Reprise — batterie de cinématiques, lot 5 : de l'essai « Retenu » à « Vidéos AVA »

Lis `docs/plan_batterie_cinematiques.md` (§ 2 « De Gumlet au jeu », § 4, § 5 et la ligne 5 du § 6) dans
`~/CodeProjects/memoways/ava-proto1` (main à jour ; vérifier `git status`, branches et PR ouvertes). Réalise **le lot 5,
et seulement lui**. Réponds en français simple.

## Objectif

Une fonction qui prend un essai « Retenu », dépose sa vidéo dans Gumlet et crée la page « Vidéos AVA » préremplie
depuis le plan. Preuve : une vidéo du pilote arrivée dans « Vidéos AVA » avec des champs justes.

## Étapes

1. Lire (sans rien écrire) les plans et essais du pilote ; lister les essais « Retenu » et leur vidéo. S'il n'y en a
   aucun, le dire et s'arrêter là-dessus : « Retenu » est posé par un humain.
2. Lire `import-gumlet-videos` et `sync-notion` : où la page « Vidéos AVA » est créée, quels champs elle attend.
   Vérifier qu'un essai déposé ne devient pas jouable avant le lot 6.
3. Proposer en quelques lignes la fonction, les champs recopiés et ce qui sera créé ; attendre l'accord avant le
   redéploiement, le premier dépôt Gumlet et la première page.
4. Code et tests, puis redéploiement par Lovable et preuve par un appel réel sur **une** vidéo.

## État vérifié (13 décembre 2026)

- Notion Gamilab (get-self `7e1a9a09-09cb-4deb-a306-83a29b831bc2`) : Plans
  `collection://43462322-e595-819e-9e73-000b8bb63cad`, Essais `collection://43462322-e595-8133-ba37-000be2c03916`,
  « Vidéos AVA » base `478685a5b31e45b5bc534bcf905b9124`.
- Pilote : J-1.07, J-1.08, J-1.10 retenus (à relire dans Notion au début). Hors pilote : J-2.20 et J-5.08 jugés bons en
  conversation, « À juger » dans Notion.
- Aucun code ne dépose encore un fichier dans Gumlet (secret serveur `GUMLET_API_KEY` déjà présent pour les lectures).

## Limites

Base Caractères en lecture seule. N'écrire dans « Commentaire humain » que sur demande ; jamais « Retenu », « En test »
ni « En ligne » (lot 6). Dans « Vidéos AVA », seulement les pages créées par ce lot. Secrets côté serveur. Redéploiement,
dépôt Gumlet et création de pages sur accord ; aucune publication de l'application. Aucun accès au Trousseau.

## Livraison

Selon CLAUDE.md et AGENTS.md (`npm run test:quality`, `npm run test:delivery`, PR, garde `ship-pr` via
`github-delivery-exec`, vérification sur `origin/main`, synchronisation). Puis s'arrêter et donner le prompt de
reprise suivant, précédé de son explication simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer,
comment), avec la même obligation pour le lot suivant.

# Prompt de reprise — Nouvel admin d'Ava, lot 3 : pages pour Soleure

**À lancer les 26-27 décembre 2026, à deux conditions** : les lots 1 et 2 sont fusionnés et sans défaut connu ; les résultats des essais
de Romed et Benoît sont écrits ci-dessous. S'ils manquent, le dire et s'arrêter : ces essais peuvent changer la maquette.

## Retours des essais à remplir

Pour chaque essai : trouvé ou non, temps, premier endroit regardé. Consignes : fin de `docs/plan_admin_v2.md`.

| Essai | Romed | Benoît |
|---|---|---|
| 1. Durée maximale de l'appel | | |
| 2. Tous les nouveaux appels en voix | | |
| 3. Phrase d'accueil d'Emma | | |
| 4. Ouvrir l'anglais au public | | |
| 5. Couper la note des vidéos pendant l'appel | | |

Un essai raté ou long de plus d'une minute change la maquette avant le code.

---

Projet Ava, dépôt `memoways/ava-proto1`, checkout canonique `/Users/ulrich/CodeProjects/memoways/ava-proto1`, sans worktree, main à
jour et contenant l'harmonisation (« Nouvel admin, harmonisation sur la V4 » dans le CHANGELOG). Réalise ce lot, et seulement ce lot, jusqu'à la fusion sur main,
puis arrête-toi. Réponds en français simple et court. Un seul agent à la fois sur Ava : si un autre chat y travaille, dis-le et arrête-toi.

## Règle n° 1

Aucun bug, aucune régression, aucun effet sur le jeu. **L'admin actuel reste celui par défaut et ne change pas.** Aucune clé ni valeur de
réglage changée, aucune migration, aucune fonction serveur, aucune écriture en base pendant le travail, **aucune publication Lovable**
(rien avant le 29 décembre au soir, puis accord séparé d'Ulrich). Main reste publiable à tout moment.

## À lire

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md` et du CHANGELOG, `docs/plan_admin_v2.md` (règles d'écran, « Les deux pages
jugées trop touffues », garde-fous, points délicats, vérification, lots 1 et 2 et harmonisation livrés), les cinq pages dans
`docs/maquettes/admin_v4.html`, leurs lignes dans `docs/inventaire_reglages_admin.json` et `docs/inventaire_fonctions_admin.json`.
Code : `src/pages/admin-v2/panels.tsx`, `src/components/adminV2/`, `src/services/adminSettingsRow.ts`,
`src/components/adminV2/redonePages.ts`, et les panneaux actuels des quatre pages existantes.

## À faire

Une page à la fois, dans cet ordre. Si le temps manque, s'arrêter entre deux pages : une page non refaite garde son panneau actuel.

1. Cadrage d'environ 10 lignes. Références avant modification, comme au lot 2.
2. **Accès & invitations** (5 réglages, 25 fonctions), la plus petite : elle fixe la façon de faire.
3. **Festival & places** : déjà refaite le 23 décembre (`src/pages/admin-v2/festival/`). Y porter seulement les corrections venues des
   essais. Ses quatre graphiques « nouveau » attendent des données par heure et par poste qui n'existent pas : ne pas les inventer.
4. **Appareils** (6 réglages, 24 fonctions). Trois cartes, le résultat réel et sa raison, un seul tableau des voix. **Max et Emma
   seulement** : les quatre personnages attendent la fin des tests du 29 décembre.
5. **Langues** (16 réglages, 96 fonctions). Publier, Traduire, Écouter et parler. Un seul état parent : les traductions chargées
   décident si « Publique » est permise.
6. **Cockpit** (page neuve) : lecture seule, plus « Voix partout », qui relit le budget juste avant d'écrire. Chaque chiffre vient du
   calcul de sa page d'origine. Il lui faut une adresse neuve : l'ajouter sans changer celles qui existent. Dire à Ulrich si `/admin`
   ouvre encore les Parties ou le Cockpit dans le nouvel admin.

Pour chaque page :
- Une seule logique, deux présentations : l'état et l'enregistrement du panneau actuel passent dans un hook partagé, que l'ancien
  panneau utilise aussi. Ses tests restent verts sans modification.
- Tout enregistrement passe par `saveAdminSettingChanges`, ou par la fonction propre du panneau pour ce qu'il refuse (tables,
  invitations, mot de passe public). Montrer `adjusted`. Même objet enregistré que l'admin actuel : test par clé.
- Reprendre l'habillage et les morceaux déjà là (`docs/plan_admin_v2.md`, « Harmonisation sur la V4 ») plutôt que d'en créer.
- Inscrire la page dans `REDONE_PAGES` : le test d'inventaire devient bloquant.
- Relire la page code ouvert à côté : calcul de chaque chiffre, statuts des filtres, règles des textes au survol.
- Barre d'enregistrement avec les changements (avant → après) ; brouillon protégé ; confirmation avant une action qui efface.

## Pièges connus

- Tailwind lit tous les fichiers de `src/` : comparer le CSS construit avant et après.
- Un seul panneau est monté à la fois : changer de sous-page perd son état, sauf brouillon protégé.
- `searchSettings.json` se refait depuis l'inventaire (commande dans le plan, lot 2). Les entrées des pages sans onglet (Cockpit, Modes
  de test) ne sont pas cherchables tant que la page n'est pas montrée : `ADMIN_V2_MENU`, champ `tabs`.
- Changer d'environnement recharge la page : garder ce rechargement.
- Traductions, identité des avatars et forfaits sont partagés avec la production, même depuis un bac à sable : le dire à l'écran.
- `MOVED_ADMIN_PATHS` et `adminNavigation.ts` sont téléchargés par le joueur : n'y ajouter que le strict nécessaire.

## Limites

`deviceServices`, `locale/services`, `locale/avatars` et `environmentComparison` ne changent pas. Base Caractères Notion en lecture seule.
PR 24 et travail étranger préservés. Dépôt public : aucune donnée de testeur, aucun secret, aucune réplique du film. Gami DigiDouble
exclu. Aucun animal affiché. Aucun accès au Trousseau. Jamais `gh` nu : passer par
`~/CodeProjects/_shared/scripts/github-delivery-exec`.

## Validations et livraison

Node 22 : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. `frenchScreens.test.tsx`,
`Admin.navigation.test.ts` et `admin-navigation.spec.ts` verts **sans les modifier** ; `admin-v2.spec.ts` complété. Captures des écrans
joueur et des panneaux de l'admin actuel identiques avant et après. Chaque page refaite regardée dans un navigateur : sombre, clair,
ordinateur, tablette, clavier. Relecture par un sous-agent à contexte neuf, page par page. Puis commit, push, PR, CI verte sur le HEAD
exact, fusion par `.github/scripts/ship-pr.mjs`, SHA vérifié sur origin/main, nettoyage de notre branche, sans redemander.

## Clôture

Compte rendu court : fait, vérifié, restant, et les pages non refaites s'il en reste. Écrire `docs/prompt_reprise_admin_v2_lot_4.md`
(Personnages, Appel & rythme), à lancer après les tests du 29 décembre et après le lot « quatre personnages », sinon le dire. Livrer ce
prompt prêt à copier, **précédé de son explication** : ce qu'il fait, pourquoi, quand, avant de le lancer, comment. Même obligation pour
le lot suivant. Puis arrêt.

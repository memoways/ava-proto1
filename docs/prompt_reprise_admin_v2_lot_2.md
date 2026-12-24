# Prompt de reprise — Nouvel admin d'Ava, lot 2 : nouveau cadre

**Lancé et livré le 23 décembre 2026.** Suite : [un seul prompt jusqu'à la fin](prompt_admin_v2_jusqu_au_bout.md).

## Cadrage (23 décembre)

1. But : le nouveau cadre (menu, en-tête, recherche) autour des panneaux actuels, sans changer un réglage.
2. D'abord les références : site construit, écrans du joueur, 38 onglets de l'admin actuel en quatre vues.
3. Un aiguillage chargé à la demande choisit l'admin ; l'actuel par défaut, le choix gardé dans le navigateur seulement.
4. Ce que `Admin.tsx` contenait en propre (synchro, fragments, mot de passe public…) déménage sans changement, pour servir aux deux.
5. Le menu ne change que l'ordre et les noms : les adresses viennent toujours de `adminNavigation.ts`.
6. Un seul panneau monté, chargé à la demande ; ouvrir n'écrit rien, prouvé avec une contre-épreuve sur l'admin actuel.
7. Styles sous `html[data-admin="v2"]`, aucune classe Tailwind nouvelle.
8. Preuve d'absence d'effet : CSS et script du joueur comparés, captures comparées, tests existants inchangés.
9. Hors lot : toute page refaite, la base, les fonctions serveur, les quatre personnages, la publication.
10. Fini quand : contrôles verts, 38 onglets regardés, relecture neuve traitée, fusion vérifiée sur main, prompt du lot 3 livré.

Projet Ava, dépôt `memoways/ava-proto1`, checkout canonique `/Users/ulrich/CodeProjects/memoways/ava-proto1`, sans worktree, main à
jour et contenant le lot 1 (« Nouvel admin, lot 1 » dans le CHANGELOG). Réalise ce lot, et seulement ce lot, jusqu'à la fusion sur
main, puis arrête-toi. Réponds en français simple et court. Un seul agent à la fois sur Ava : si un autre chat y travaille, dis-le et
arrête-toi.

## Règle n° 1

Aucun bug, aucune régression, aucun effet sur le jeu. **L'admin actuel reste celui par défaut et ne change pas**, à un bouton près :
« Essayer le nouvel admin ». Aucune clé ni valeur de réglage changée, aucune migration, aucune fonction serveur, aucune écriture en
base, **aucune publication Lovable** (rien avant le 29 décembre au soir, puis accord séparé d'Ulrich). Main reste publiable à tout moment.

## À lire

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md` et du CHANGELOG, `docs/plan_admin_v2.md` (trois changements, menu, règles
d'écran, garde-fous 1 à 8, « Lot 1 : ce qu'il a livré »), cadre et menu de `docs/maquettes/admin_v4.html`. Code :
`src/pages/Admin.tsx`, `src/services/adminNavigation.ts`, `src/components/admin/unsaved/`, `src/components/adminV2/`,
`src/pages/Admin.navigation.test.ts`, `tests/e2e/admin-navigation.spec.ts`.

## À faire

1. Cadrage d'environ 10 lignes. Références avant modification : site construit, captures des écrans joueur et de l'admin actuel.
2. **Aiguillage** : `src/App.tsx` charge `src/pages/AdminEntry.tsx`, qui choisit l'admin actuel ou `src/pages/admin-v2/`. Choix par
   `?admin=v2` ou `?admin=classique`, gardé dans le navigateur, jamais en base. Un choix illisible donne l'admin actuel. Un bouton dans
   chacun pour passer à l'autre, qui respecte un brouillon non enregistré et garde la page ouverte.
3. **Menu** : `ADMIN_V2_MENU` dans `adminNavigation.ts`, 21 pages rangées comme dans le plan, sous-onglets compris. **Aucune adresse ne
   change.** Les deux derniers groupes sont repliés, avec mémoire dans le navigateur. Les 38 onglets actuels ont chacun une place, une
   seule. Les pages neuves (Cockpit, Modes de test, réglages sans écran) attendent leur lot : ne montre pas de page vide.
4. **En-tête** : environnement, clair ou sombre, comparer les environnements, tester, inviter, se déconnecter : toutes les fonctions de
   l'en-tête actuel (`cadre-*` dans `docs/inventaire_fonctions_admin.json`).
5. **Recherche** (⌘K et bouton) : trouve une page ou un réglage par son nom, son ancien nom (`old`) et l'ancien nom de l'onglet, sans
   accents ni majuscules. Elle ouvre la page. Les données viennent de l'inventaire, sans charger 493 réglages au démarrage.
6. **Contenu** : le panneau actuel, monté tel quel. Une seule page montée à la fois. Ouvrir l'admin n'écrit rien :
   `hydrateAllSettings({ readOnly: true })`, prouvé par un test avec le faux client du lot 1 (`src/test/fakeAdminSettings.ts`).
7. **Styles** : `useAdminV2Root` et `admin-v2.css`, pour le cadre seulement. Vérifie à l'œil que les panneaux actuels restent lisibles
   dans le nouveau cadre, en sombre et en clair. Ajoute les nouveaux importateurs à la liste de `adminV2.styles.test.ts`.
8. **Tests** : les 38 onglets dans le menu, une fois ; anciennes adresses et redirections dans le nouvel admin (équivalent
   d'`admin-navigation.spec.ts`) ; brouillon non enregistré ; bascule dans les deux sens ; adresse inconnue.

## Pièges connus

- Tailwind lit tous les fichiers de `src/` : une classe nouvelle entre dans le CSS du joueur. Compare le CSS construit avant et après.
  Une classe en plus est permise seulement si elle ne change aucune règle existante ; dis lesquelles.
- L'admin actuel est chargé à la demande : le joueur ne doit pas télécharger le nouveau cadre.
- `REDONE_PAGES` (`src/components/adminV2/redonePages.ts`) reste vide : montrer un panneau actuel n'est pas refaire une page.
- Un bouton ajouté à l'admin actuel fait échouer le test d'inventaire : l'inscrire dans `docs/inventaire_fonctions_admin.json`.
- Changer d'environnement recharge la page, comme aujourd'hui. Sans cela, un enregistrement d'avatar en cours pourrait écrire le bac à
  sable dans la production (plan, « Lot 1 : ce qu'il a livré »).
- Une adresse par sous-onglet : la garde des brouillons ne compare que le chemin (`UnsavedChanges.tsx`).

## Limites

Aucune page refaite dans ce lot. `deviceServices`, `locale/services`, `locale/avatars` et `environmentComparison` ne changent pas (les
quatre personnages attendent la fin des tests du 29 décembre). Base Caractères Notion en lecture seule. PR 24 et travail étranger
préservés. Dépôt public : aucune donnée de testeur, aucun secret, aucune réplique du film. Gami DigiDouble exclu. Aucun animal affiché.
Aucun accès au Trousseau. Jamais `gh` nu : passer par `~/CodeProjects/_shared/scripts/github-delivery-exec`.

## Validations et livraison

Node 22 : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. `frenchScreens.test.tsx`,
`Admin.navigation.test.ts` et `admin-navigation.spec.ts` verts **sans les modifier**. Captures des écrans joueur identiques avant et
après (ordinateur, iPhone, iPad). Nouvel admin regardé dans un navigateur : les 38 onglets ouverts un par un, sombre et clair, ordinateur
et tablette, clavier. Relecture par un sous-agent à contexte neuf. Puis commit, push, PR, CI verte sur le HEAD exact, fusion par
`.github/scripts/ship-pr.mjs`, SHA vérifié sur origin/main, nettoyage de notre branche, sans redemander.

## Clôture

Compte rendu court : fait, vérifié, restant. Écrire `docs/prompt_reprise_admin_v2_lot_3.md` (Cockpit, Festival & places, Appareils,
Langues, Accès & invitations), à lancer les 26-27 décembre seulement si les lots 1 et 2 sont solides et si les essais de Romed et Benoît
sont connus, sinon le dire. Livrer ce prompt prêt à copier, **précédé de son explication** : ce qu'il fait, pourquoi, quand, avant de le
lancer, comment. Même obligation pour le lot suivant. Puis arrêt.

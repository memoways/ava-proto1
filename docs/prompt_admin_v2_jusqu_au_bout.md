# Prompt — Nouvel admin d'Ava : terminer tout le redesign

Décision d'Ulrich du 24 décembre 2026 : **un seul prompt jusqu'à la fin**. Aucune attente en cours de route ; l'avis de Romed et Benoît
vient après la dernière page. Remplace les prompts par lot. Si un chat s'arrête, recoller le même prompt : le tableau d'avancement dit où
reprendre.

## Avancement (tenu par l'agent, dans chaque PR)

Déjà fait : cadre et menu, habillage V4 des 38 panneaux, **Décisions vidéo**, **Festival & places** (sauf « Coût cumulé », sans données par jour).

| Étape | Pages à refaire | État |
|---|---|---|
| 1. Diffusion | Accès & invitations, Appareils, Langues, Cockpit | fait (24 décembre) |
| 2. Personnages et appel | Personnages, Appel & rythme | fait (24 décembre) |
| 3. Game Master et vidéos | Game Master avec « Attitude et parole », Cinématiques & extraits, Modes de test | fait (24 décembre) |
| 4. Retours et surveillance | Parties, Questionnaires, Alertes & latences, Coûts | fait (24 décembre) |
| 5. Tests et moteurs | Essais voix & mémoire, Traces & notation, Voix & écoute, Avatars vidéo, Modèles & mémoire, Mode d'emploi, Comparer | fait (24 décembre) |
| 6. Quatre personnages | Ava et Léo dans Appareils, Langues et les écrans du plan, inactifs | fait (24 décembre) |
| 7. Recette | Toutes les pages ensemble, écarts avec la production, défauts restants | fait (24 décembre), revu après l'étape 6 |

**Toutes les étapes sont faites.** Restent la question de la publication, l'avis de Romed et Benoît, puis le choix de l'admin par défaut.

## Comment avancer

- Enchaîner les étapes dans l'ordre, **sans s'arrêter entre deux et sans demander à Ulrich de valider, relire, remplir ou relancer**.
- Une étape = une branche, une PR, une fusion. Une étape trop grosse se coupe en plusieurs PR. Après chaque fusion : main à jour, ligne du
  tableau passée à « fait », étape suivante dans le même chat.
- Un choix de détail se tranche avec la maquette V4 et le plan, puis se note dans le compte rendu. À défaut, garder le comportement actuel.
- Une page qui bloque garde son panneau actuel ; le noter, passer à la suivante, y revenir à l'étape 7.
- L'étape 6 touche des réglages lus par le jeu. Elle devait attendre le 30 décembre 2026 ; le 24, Ulrich a demandé de finir tout de suite.
  Développement et fusion permis ; **aucune publication avant le 29 au soir, et seulement avec son accord**.
- S'arrêter seulement pour : un risque pour le jeu, une action en production, un conflit avec le travail d'un autre, ou la fin.

## Règle n° 1

Aucun bug, aucune régression, aucun effet sur le jeu. L'admin classique reste celui par défaut et son aspect ne change pas. Aucune clé ni
valeur de réglage changée, aucune migration, aucune fonction serveur, aucune écriture en base pendant le travail. **Aucune publication
Lovable** : elle se demande une seule fois, à la fin. Main reste publiable à tout moment.

## À lire

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md` et du CHANGELOG, `docs/plan_admin_v2.md` en entier. Puis, à chaque page : son
dessin dans `docs/maquettes/admin_v4.html`, ses lignes dans `docs/inventaire_reglages_admin.json` et
`docs/inventaire_fonctions_admin.json`, son panneau actuel. Code commun : `src/pages/admin-v2/panels.tsx`, `src/components/adminV2/`,
`src/services/adminSettingsRow.ts`, `src/components/adminV2/redonePages.ts`. Modèles de pages déjà refaites :
`src/pages/admin-v2/decisions/` et `src/pages/admin-v2/festival/`. Référence de qualité voulue par Ulrich : Latences PostHog.

## Pour chaque page

- Références avant modification. Cadrage de quelques lignes par étape, dans la PR.
- Une seule logique, deux présentations : l'état et l'enregistrement du panneau actuel passent dans un hook partagé, que l'admin
  classique utilise aussi. Ses tests restent verts sans modification.
- Tout enregistrement passe par `saveAdminSettingChanges`, ou par la fonction propre du panneau pour ce qu'il refuse. Montrer
  `adjusted`. Même objet enregistré que l'admin classique : test par clé.
- Reprendre l'habillage et les morceaux existants (plan, « Harmonisation sur la V4 ») plutôt que d'en créer.
- Inscrire la page dans `REDONE_PAGES` : le test d'inventaire devient bloquant. Rien ne se perd.
- Relire la page code ouvert à côté : calcul de chaque chiffre, statuts des filtres, règles des textes au survol.
- Barre d'enregistrement avec les changements (avant → après), brouillon protégé, confirmation avant une action qui efface.

## Points propres à certaines pages

- **Appareils, Langues** : les quatre personnages depuis l'étape 6, Ava et Léo « Inactif ». Langues : un seul état parent, les traductions chargées décident si
  « Publique » est permise.
- **Cockpit** : lecture seule, plus « Voix partout », qui relit le budget juste avant d'écrire. Chaque chiffre vient du calcul de sa page
  d'origine. Adresse neuve, sans changer celles qui existent.
- **Personnages** : quatre colonnes, Ava et Léo visibles et verrouillés. L'écran actuel des identifiants recopie aussi les voix dans les
  fiches techniques (`profilesToSync`) : la nouvelle page doit le faire.
- **Game Master et « Attitude et parole »** : même version enregistrée, donc un seul brouillon partagé, protégé contre deux auteurs.
- **Modes de test** : écrit par `adminSettingsRow` ; les pages d'origine montrent la valeur en lecture seule avec un lien.
- **Alertes & latences** : sous-pages jamais empilées ; les deux sources de latence restent.
- **Festival** : ne pas inventer les quatre graphiques sans données.

## Pièges connus

- Tailwind lit tous les fichiers de `src/` : comparer le CSS construit avant et après.
- Un seul panneau est monté à la fois : changer de sous-page perd son état, sauf brouillon protégé.
- `searchSettings.json` se refait depuis l'inventaire (commande dans le plan, lot 2). Cockpit et Modes de test ne sont cherchables
  qu'une fois montrés : `ADMIN_V2_MENU`, champ `tabs`.
- Changer d'environnement recharge la page : garder ce rechargement.
- Traductions, identité des avatars et forfaits sont partagés avec la production, même depuis un bac à sable : le dire à l'écran.
- `MOVED_ADMIN_PATHS` et `adminNavigation.ts` sont téléchargés par le joueur : n'y ajouter que le strict nécessaire.

## Vérifier et livrer chaque PR

Node 22 : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. `frenchScreens.test.tsx`,
`Admin.navigation.test.ts` et `admin-navigation.spec.ts` verts **sans les modifier** ; `admin-v2.spec.ts` complété. Captures des écrans
joueur et de l'admin classique identiques avant et après. Chaque page regardée dans un navigateur : sombre, clair, ordinateur, tablette,
clavier. Relecture par un sous-agent à contexte neuf. Puis commit, push, PR, CI verte sur le HEAD exact, fusion par
`.github/scripts/ship-pr.mjs`, SHA vérifié sur origin/main, nettoyage de notre branche, sans redemander.

## Limites

Base Caractères Notion en lecture seule. PR 24 et travail étranger préservés ; un seul agent actif sur Ava. Dépôt public : aucune donnée
de testeur, aucun secret, aucune réplique du film. Gami DigiDouble exclu. Aucun animal affiché. Aucun accès au Trousseau. Jamais `gh` nu :
`~/CodeProjects/_shared/scripts/github-delivery-exec`. Le retrait de l'admin classique attend la fin de Soleure : hors de ce chantier.

## À la fin

1. Mettre à jour la [page Notion pour Romed et Benoît](https://app.notion.com/p/44062322e59581bd98e0ed559659e83a) (workspace Gamilab) selon le
   menu final, puis donner son lien à Ulrich. C'est Ulrich qui leur demande leur avis.
2. Compte rendu court avec captures : fait, vérifié, restant, choix tranchés, défauts anciens trouvés.
3. Poser une seule question à Ulrich : publier le nouvel admin, oui ou non. Le rendre celui par défaut se décide après l'avis de Romed et
   Benoît.

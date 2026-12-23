# Prompt de reprise — Nouvel admin d'Ava, lot 1 : filet et socle

**Lancé et livré le 23 décembre 2026.** Trois changements d'Ulrich ce jour-là priment sur la suite de ce fichier :

1. Lancé sans attendre le 30 décembre. La section « Retours à remplir » reste vide, sans la demander.
2. **Point 4 retiré**, repoussé après les tests du 29 décembre : `deviceServices`, `locale/services` et `locale/avatars` sont lus par le
   jeu. Aucun de ces fichiers ni `environmentComparison` n'a changé. Aucune entrée ajoutée pour Ava et Léo.
3. « Gel » = aucune publication Lovable avant le 29 décembre au soir. Fusion permise si main reste publiable à tout moment.

**Calendrier** : lot 1 les 23-24 ; lot 2 les 24-25 ; lot 3 les 26-27 si les deux premiers sont solides ; aucune publication les 28-29 ;
dès le 30, copie de tous les réglages et publication sur accord d'Ulrich, l'admin actuel restant celui par défaut.

## Cadrage (23 décembre)

1. But : un filet et un socle pour le nouvel admin, sans rien montrer.
2. D'abord figer ce que l'admin actuel enregistre pour ses 31 clés, sur le code non modifié, avec un faux client.
3. Puis un seul écrivain, `adminSettingsRow`, qui doit produire les mêmes objets.
4. Il passe toujours par la fonction d'enregistrement de la clé et n'écrit rien si la lecture échoue.
5. Jetons et composants sous `html[data-admin="v2"]`, classes à part, sans classe Tailwind nouvelle.
6. Catalogue chargé seulement en développement.
7. Deux tests d'inventaire : réglages et fonctions.
8. Preuve d'absence d'effet : site construit comparé, captures du joueur comparées, tests existants inchangés.
9. Hors lot : tout écran, le menu, la base, les fonctions serveur, les quatre personnages, la publication.
10. Fini quand : contrôles verts, relecture neuve traitée, fusion vérifiée sur main, prompt du lot 2 livré.

Projet Ava (dépôt `memoways/ava-proto1`, checkout `/Users/ulrich/CodeProjects/memoways/ava-proto1`, main à jour, contenant le
lot 0 du nouvel admin). Réalise ce lot, et seulement ce lot, puis stop. Répondre en français simple.

## Retours à remplir

- Avis d'Ulrich sur la maquette reprise (deuxième version, 23 décembre) : …
- Décision sur le chantier de mécanique du Game Master (`docs/plan_mecanique_game_master.md`, lot M1 avant ou après Soleure) : …
- Essais de Romed et Benoît (trouvé ou non, temps, premier endroit regardé) : …
- Réglages à changer de niveau (Essentiel, Fin, Expert) : …

## Règle n° 1

Aucun bug, aucune régression, aucun effet sur le jeu. **Rien de visible dans ce lot**, ni pour le joueur, ni dans l'admin.

## À lire d'abord

`CLAUDE.md`, `AGENTS.md`, début de `docs/etat_courant.md`, `git status`, six derniers commits, début du CHANGELOG,
`docs/plan_admin_v2.md` (garde-fous, « Personnage ou Game Master », quatre personnages, vérification),
`docs/inventaire_reglages_admin.md` (pièges et tableau « Un même objet, plusieurs pages »), début de
`docs/inventaire_fonctions_admin.md`, `docs/maquettes/admin_v4.html` (jetons en tête du style). Code :
`src/services/environmentContext.ts`, `src/services/experienceSettings.ts`, `src/services/characterRegistry.ts`,
`src/services/deviceServices.ts`, `src/services/locale/services.ts`, `src/services/locale/avatars.ts`,
`src/services/environmentComparison.ts`, `src/components/admin/layout/`, `src/components/admin/unsaved/`.

## À faire

1. Cadrage d'environ 10 lignes ; main propre, branches, PR et chats vérifiés.
2. **Références avant de toucher quoi que ce soit** : pour chaque clé qui a un écran, l'objet enregistré aujourd'hui quand on change
   un champ (clé, environnement, tous les champs, réglages sans écran compris). **En test, avec un faux client Supabase : jamais dans
   le vrai admin**, qui écrirait en base. Captures des écrans joueur (ordinateur, iPhone, iPad).
3. **`src/services/adminSettingsRow.ts`** : relire l'objet, appliquer seulement les champs changés, écrire l'objet **complet** par **la
   fonction d'enregistrement et le normaliseur propres à la clé**, relire. `saveEnvironmentSetting` n'est que le cas par défaut. À ne
   jamais contourner : `saveStreamingAvatarSettingsToDB` (identifiants sur la production, le reste dans le bac à sable),
   `saveSpeechPerformanceSettings` (refusée en production, version contrôlée), les enregistrements de `ava_tts_character_voices` et
   `billing.service_plans` (toujours en production). Une clé sans fonction connue est refusée. Le jeu prend la ligne du bac à sable
   entière : un objet partiel le changerait. Tests : deux pages qui enregistrent l'une après l'autre ne s'effacent plus ; un
   identifiant d'avatar changé depuis un bac à sable arrive bien en production. Aucun écran ne l'utilise encore.
4. **RETIRÉ le 23 décembre, repoussé après le 29.** Réglages ouverts aux quatre personnages (`deviceServices`, `locale/services`, `locale/avatars`,
   `environmentComparison`), dans l'ordre du registre. Résultat strictement identique pour Max et Emma. Les normaliseurs gardent les
   quatre, mais l'admin actuel continue d'en afficher deux : ses écrans parcourent aujourd'hui ces mêmes listes
   (`DevicesTab.tsx:257`, `LocaleServicesPanel.tsx:243,333,351`, `localeServicesSummary.ts:65,72`), donc leur donner une liste à part
   (Max et Emma). **Ne pas toucher** `availability` ni `normalizeActiveCharacters`. Tant que ce lot n'est pas publié, l'admin en
   ligne efface les voix d'Ava et Léo : ne rien préparer pour eux avant, et le dire dans le compte rendu.
5. **Jetons et composants**, tous sous `html[data-admin="v2"]` : `SettingRow`, `Stat`, bulle d'aide, repli unique, niveaux.
   Catalogue sous `/__preview/admin-catalogue`. Ni `:root`, ni règles globales de `src/index.css`, ni classes de `ui/button`,
   `ui/input`, `ui/dialog`, `ui/label`, `ui/checkbox`.
6. **Test de l'inventaire** : lit `docs/inventaire_reglages_admin.json` et prépare la comparaison avec les pages du nouvel admin
   (elle deviendra bloquante page par page, dès le lot 2). Il échoue si une clé de l'inventaire n'existe plus dans `src/` ou
   `supabase/` (retirer d'abord les parties variables `<…>` et `${…}`), et si un champ d'un objet de réglages typé de
   `src/services/` n'a pas d'entrée : c'est ainsi que 14 oublis ont été trouvés au lot 0.
7. **Test des fonctions** : même principe avec `docs/inventaire_fonctions_admin.json`. Chaque page du nouvel admin déclare les
   identifiants des fonctions qu'elle montre ; une page n'est « refaite » que si tous ceux de l'inventaire y sont. Il échoue aussi si
   un écran d'admin actuel gagne un bouton, un filtre ou une colonne absent de l'inventaire. Non bloquant dans ce lot, bloquant page
   par page ensuite.

## Limites

Aucune page déplacée, aucun menu changé, aucune clé ni valeur changée. Aucune donnée en base, aucune publication Lovable. Base Caractères Notion en lecture seule. Préserver la PR 24 et le
travail étranger. Gami DigiDouble exclu. Aucun animal affiché. Aucun accès au Trousseau.

## Validations et livraison

Node 22 : `npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`.
`src/services/locale/frenchScreens.test.tsx`, `Admin.navigation.test.ts` et `tests/e2e/admin-navigation.spec.ts` verts **sans les
modifier**. Captures des écrans joueur identiques avant et après. Catalogue regardé dans un navigateur, sombre et clair, ordinateur
et tablette, au clavier. Relecture par un sous-agent à contexte neuf. Puis commit, push, PR, CI verte sur le HEAD exact, fusion par
`.github/scripts/ship-pr.mjs`, nettoyage de notre branche, sans redemander.

## Clôture

Compte rendu court : fait, vérifié, restant, « rien de visible ». Écrire `docs/prompt_reprise_admin_v2_lot_2.md` (nouveau cadre :
menu, recherche, bascule entre les deux admins, les 38 onglets actuels montés tels quels) et le livrer **avec son explication** : ce
qu'il fait, pourquoi, quand, avant de le lancer, comment. Puis arrêt.

# Prompt de reprise : lot 4, navigation et en-tête de l'admin

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : la rubrique « Expérience » est coupée en trois (Conversation, Vidéo, Diffusion), le bandeau
SANDBOX rentre dans l'en-tête, chaque onglet a une courte description au survol. Les anciennes adresses continuent
de fonctionner.
**Pourquoi** et **enjeu** : dix onglets de trois métiers différents sont aujourd'hui côte à côte, on cherche. Si on ne
le fait pas, les écrans sont lisibles mais toujours difficiles à trouver.
**Quand** : après avoir essayé les écrans Réglages personnages et Voix (lot 3). Aucun autre lot n'en dépend côté
données.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_admin_lisibilite.md (principes communs, notes de livraison des lots 1 à 3, et lot 4), puis réalise le
lot 4, et seulement lui : navigation et en-tête de l'admin.

État au 11 décembre 2026 : dépôt memoways/ava-proto1, lots 1 à 3 fusionnés (vérifier origin/main et les PR), publication
à vérifier. Gabarit : src/components/admin/layout/. Aperçus hors ligne : src/dev/.

Fichiers de départ : src/pages/Admin.tsx et le registre de navigation qu'il utilise (chercher les tests
Admin.navigation.test.ts et les routes /admin/<rubrique>/<page>).

Périmètre :
1. Rubrique « Expérience » scindée : Conversation (Atelier de parole, Orchestration, Réglages GM, Réglages
   personnages), Vidéo (Cinématiques, Extraits, Décisions vidéo, Importation vidéo), Diffusion (Appareils, Langues,
   Comparer les environnements, aujourd'hui dans « Mon compte »).
2. Toutes les anciennes URL redirigées vers les nouvelles, ?env= conservé ; liens internes et documentation mis à jour.
3. Bandeau SANDBOX intégré à l'en-tête : pastille colorée près du sélecteur d'environnement, une ligne gagnée. La
   différence avec la production doit rester évidente.
4. Une courte description de chaque onglet au survol.

Limites : aucun changement de comportement des panneaux, de clé ni de valeur ; aucune migration, aucune écriture
Notion hors tâche ; ne pas toucher au contenu des panneaux (lot 5). Garder les data-testid. Respecter la garde de
brouillons non enregistrés (UnsavedChangesProvider) lors des changements d'onglet.

Validations : lint, tests (dont Admin.navigation), test de chaque ancienne URL ; captures avant / après à 1 920 px
(docs/captures/admin_lisibilite_lot_4/, sans donnée personnelle), liées dans la PR.

Livraison selon CLAUDE.md et AGENTS.md (branche du lot, test:quality, test:delivery, test:e2e:prepush, PR, CI verte
sur le HEAD exact, garde ship-pr.mjs, nettoyage), STORY / CHANGELOG / docs/etat_courant.md et le plan à jour dans la
branche (pas de HANDOFF.md dans ce dépôt), puis écrire docs/prompt_reprise_admin_lisibilite_lot_5.md (tour des autres
panneaux, avec la barre jaune qui se superpose sur Réglages GM faute de ownBar) avec la même explication avant le bloc
et la même obligation de prompt de reprise, et s'arrêter : un lot, puis stop.

Première action : lister les rubriques, onglets et URL actuels et proposer la table ancienne URL → nouvelle URL dans
le plan, puis implémenter.
```

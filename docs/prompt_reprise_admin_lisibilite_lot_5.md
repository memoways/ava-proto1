# Prompt de reprise : lot 5, tour des autres panneaux de l'admin

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : Sessions, Décisions vidéo, Qualité, Technique avancée et Données prennent le même rangement que
Réglages GM, et les deux barres d'enregistrement ne se recouvrent plus sur Réglages GM.
**Pourquoi** et **enjeu** : ces écrans sont les derniers à plat. Si on ne le fait pas, rien ne casse ; ils restent plus
longs à lire que les autres.
**Quand** : après avoir essayé la nouvelle navigation (lot 4). Facultatif tant que ces écrans ne gênent pas.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_admin_lisibilite.md (principes communs, notes de livraison des lots 1 à 4, et lot 5), puis réalise le
lot 5, et seulement lui : application du gabarit aux autres panneaux de l'admin.

État au 11 décembre 2026 : dépôt memoways/ava-proto1, lots 1 à 4 fusionnés (vérifier origin/main et les PR),
publication à vérifier. Gabarit : src/components/admin/layout/. Aperçus hors ligne : src/dev/. Navigation :
src/services/adminNavigation.ts (rubriques Mon compte, Données, Contenu Notion, Personnages, Conversation, Vidéo,
Diffusion, Qualité, Technique avancée).

Périmètre : Sessions, Questionnaires, Vidéo › Décisions vidéo, Qualité, Technique avancée (sauf Voix, faite au
lot 3), panneau par panneau, sans nouvelle fonction. En plus : Réglages GM (GameMasterSettingsTab.tsx) déclare
`ownBar` dans useUnsavedChanges, sinon la barre jaune commune recouvre sa barre collante. Si le périmètre dépasse un
lot raisonnable, découper en 5a / 5b dans le plan, réaliser 5a seulement et le dire.

Limites : aucun changement de comportement, de clé, de valeur par défaut ni d'adresse ; aucune migration, aucune
écriture Notion hors tâche. Garder les data-testid.

Validations : lint, tests (dont Admin.navigation, tests/e2e/admin-navigation.spec.ts et les tests des panneaux
touchés) ; vérifier qu'ouvrir un écran et enregistrer sans modification n'écrit rien ; captures avant / après à
1 920 px (docs/captures/admin_lisibilite_lot_5/, données factices), liées dans la PR.

Livraison selon CLAUDE.md et AGENTS.md (branche du lot, test:quality, test:delivery, test:e2e:prepush, PR, CI verte
sur le HEAD exact, garde ship-pr.mjs, nettoyage), STORY / CHANGELOG / docs/etat_courant.md et le plan à jour dans la
branche (pas de HANDOFF.md dans ce dépôt). S'il reste du travail, écrire le prompt de reprise du lot suivant avec la
même explication avant le bloc et la même obligation de prompt de reprise ; sinon dire que le chantier est terminé.
Puis s'arrêter : un lot, puis stop.
```

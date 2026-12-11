# Prompt de reprise : lot 3, Réglages personnages et Atelier de parole

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : dans Réglages personnages, un curseur par ligne et un radar à droite, les personnages en cartes ;
dans les réglages de voix et l'Atelier de parole, les curseurs sont groupés par effet et les réglages experts repliés.
**Pourquoi** et **enjeu** : curseurs et valeurs se touchent aujourd'hui, et 16 réglages de voix sont à plat. On risque
de bouger le mauvais.
**Quand** : après avoir essayé les écrans Cinématiques et Extraits (une remarque sur le gabarit vaut mieux avant de le
répéter). Aucun autre lot n'en dépend côté données.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_admin_lisibilite.md (principes communs, notes de livraison des lots 1 et 2, et lot 3), puis réalise le
lot 3, et seulement lui : Admin › Expérience › Réglages personnages, et l'Atelier de parole / voix.

État au 11 décembre 2026 : dépôt memoways/ava-proto1, lots 1 et 2 fusionnés (vérifier origin/main), non publiés au
moment de la livraison. Gabarit : src/components/admin/layout/ (AdminPanelHeader, AdminSection, AdminActionBar,
InfoHint) ; exemple récent : src/components/admin/video/CinematicRules.tsx. Une barre collante propre au panneau se
déclare avec ownBar dans useUnsavedChanges, sinon la barre commune la recouvre ; AdminActionBar doit être le dernier
enfant du conteneur de l'écran (voir le « barSlot » de VideoTriggersEditor.tsx). Aperçus hors ligne : src/dev/.

Fichiers : src/components/CharacterRuntimeSettingsTab.tsx, src/components/admin/CharacterStateEditor.tsx
(/admin/experience/reglages-personnages) ; src/components/SpeechPacingPanel.tsx et SpeechIntentWorkshop.tsx
(Atelier de parole) ; src/components/TTSConfigTab.tsx (onglet « voice », hors rubrique Expérience : c'est lui qui a
les 16 curseurs).

Périmètre :
1. État du personnage : un curseur par ligne, libellé / curseur / valeur alignés, axes groupés, radar de taille fixe à
   droite ; personnages en cartes sur 2 colonnes.
2. Voix : curseurs regroupés par effet (rythme, timbre, pauses…), un par ligne, réglages experts repliés.
3. Une ligne d'aide visible au plus par section ; barre d'actions collante s'il y a un brouillon.

Limites : aucun changement de comportement, de clé, de valeur par défaut ni d'URL ; aucune migration, aucune écriture
Notion hors tâche ; ne lancer aucune synthèse vocale payante ni analyse IA pour les essais ; ne pas toucher aux
panneaux des lots 4 et 5. Garder les data-testid.

Validations : lint, tests (dont CharacterStateEditor, TTSConfigTab, SpeechPacingPanel et Admin.navigation) ; vérifier
qu'ouvrir l'écran et enregistrer sans modification n'écrit rien. Captures avant / après à 1 920 px
(docs/captures/admin_lisibilite_lot_3/, sans donnée personnelle), liées dans la PR.

Livraison selon CLAUDE.md et AGENTS.md (branche du lot, test:quality, test:delivery, test:e2e:prepush, PR, CI verte
sur le HEAD exact, garde ship-pr.mjs, nettoyage), STORY / CHANGELOG / docs/etat_courant.md et le plan à jour dans la
branche (pas de HANDOFF.md dans ce dépôt), puis écrire docs/prompt_reprise_admin_lisibilite_lot_4.md (navigation et
en-tête) avec la même explication avant le bloc et la même obligation de prompt de reprise, et s'arrêter : un lot,
puis stop.
```

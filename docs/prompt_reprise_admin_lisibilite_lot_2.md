# Prompt de reprise : lot 2, Cinématiques et Extraits

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : les écrans Cinématiques et Extraits prennent le même rangement que Réglages GM : l'interrupteur
principal à côté du titre, « Quand ça part », « Rythme », les réglages de test repliés, une barre d'enregistrement en
bas, et un catalogue avec une seule barre d'outils.
**Pourquoi** et **enjeu** : réglages et boutons y sont à plat, la première vidéo arrive après trois blocs de texte.
Sans ce lot, l'admin reste rangée à un seul endroit.
**Quand** : quand tu veux, après avoir jeté un œil à Réglages GM (une remarque sur le gabarit vaut mieux avant de le
répéter). Aucun autre lot n'en dépend côté données.
**Avant de le lancer** : rien à faire.
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_admin_lisibilite.md (principes communs, note de livraison du lot 1 et lot 2), puis réalise le lot 2,
et seulement lui : Admin › Expérience › Cinématiques et Extraits.

État au 11 décembre 2026 : lot 1 livré (conteneur max-w-[1800px] ; src/components/admin/layout/ : AdminPanelHeader,
AdminSection avec repli contrôlé et compteur, AdminActionBar ; exemple d'usage : src/components/GameMasterSettingsTab.tsx).
Les deux écrans partagent src/components/VideoTriggersEditor.tsx (~1 070 lignes, prop scope="extracts") ; repli des
réglages de test : TestSettingsFold dans src/components/admin/SettingsFold.tsx ; garde de changements non
enregistrés : src/components/admin/unsaved/ ; test existant : VideoTriggersEditor.extracts.test.tsx.

Périmètre :
1. En-tête : « Cinématiques actives » à côté du titre, synchronisation Notion en pastille.
2. « Quand ça part » : Interrompre / Superposer (+ son sous la voix), cinématique à la phrase repère, cinématiques
   sans son sur smartphone.
3. « Rythme » : tours avant la 1re, tours entre deux, maximum par session, labels minimum, sur une ligne.
4. « Test » replié (bord pointillé) : mode test cinématiques, réglages temporaires.
5. Barre d'actions collante (AdminActionBar).
6. Catalogue : barre d'outils (recherche, filtres, « Les plus jouées », Actualiser, menu « IA » avec l'explication et
   l'analyse), cartes en 2 colonnes au-delà de 1 600 px, vue liste compacte en option.
7. Extraits : même gabarit pour ses règles et son catalogue. Une ligne d'aide visible au plus par section.

Limites : aucun changement de comportement, de clé, de valeur par défaut ni d'URL ; aucune migration, aucune écriture
Notion hors tâche ; ne lancer aucune analyse IA, synchronisation ni transcription pour les essais ; ne pas toucher aux
panneaux des lots 3 à 5. Garder les data-testid.

Validations : lint, tests (dont VideoTriggersEditor.extracts et Admin.navigation) ; vérifier qu'ouvrir l'écran et
enregistrer sans modification n'écrit rien. Captures avant / après à 1 920 px (docs/captures/admin_lisibilite_lot_2/,
sans donnée personnelle), liées dans la PR.

Livraison selon CLAUDE.md et AGENTS.md (branche du lot, test:quality, test:delivery, test:e2e:prepush, PR, CI verte
sur le HEAD exact, garde ship-pr.mjs, nettoyage), STORY / CHANGELOG / docs/etat_courant.md et le plan à jour dans la
branche (pas de HANDOFF.md dans ce dépôt), puis écrire docs/prompt_reprise_admin_lisibilite_lot_3.md (Réglages
personnages et Atelier de parole) avec la même explication avant le bloc et la même obligation de prompt de reprise,
et s'arrêter : un lot, puis stop.
```

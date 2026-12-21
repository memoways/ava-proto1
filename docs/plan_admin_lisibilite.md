# Plan — Admin plus lisible : grouper, hiérarchiser, alléger

> **21 décembre 2026 :** le lot 5 de ce plan est remplacé par
> [plan_audit_technique_et_design_system_admin.md](plan_audit_technique_et_design_system_admin.md) (chantier B : maquette,
> socle, navigation, pages au gabarit). Les principes ci-dessous restent valables.

Demande d'Ulrich (11 décembre 2026) : l'admin est devenue trop chargée. Boutons dans tous les sens, réglages
« à plat », beaucoup de largeur perdue sur desktop, textes inutiles, curseurs trop serrés (Réglages personnages),
et surtout **Réglages GM** : long à faire défiler, on ne sait pas ce qui compte ni s'il faut cliquer. Objectif :
qu'une personne qui arrive s'y retrouve. L'admin s'utilise **sur desktop**.

Ce plan ne change aucun comportement métier, aucun réglage enregistré, aucune clé ni URL publique : il réorganise
l'affichage.

## Diagnostic (lot 0, lecture du code et de la capture Cinématiques)

**Largeur perdue.** Toute l'admin est enfermée dans `max-w-7xl` (1 280 px, `src/pages/Admin.tsx`). Sur un écran
de 2 000 px, un tiers de la largeur reste vide, et les réglages s'empilent en hauteur.

**Navigation.** La rubrique « Expérience » porte 10 onglets qui mélangent trois métiers : la conduite de la
conversation (Atelier de parole, Orchestration, Réglages GM, Réglages personnages), la vidéo (Cinématiques,
Extraits, Décisions vidéo, Importation vidéo) et la diffusion (Appareils, Langues). « Comparer les environnements »
est rangé dans « Mon compte ». En tête, le bandeau SANDBOX occupe une ligne entière en plus de l'en-tête.

**Densité mesurée** (nombre de contrôles et de lignes d'aide par fichier) :

| Panneau | Interrupteurs | Champs | Curseurs | Zones de texte | Boutons | Lignes d'aide |
|---|---|---|---|---|---|---|
| Réglages GM (`GameMasterSettingsTab.tsx`, 832 l.) | 4 | 3 | 2 + priorités | 11 | 12 | 47 |
| Cinématiques / Extraits (`VideoTriggersEditor.tsx`, 1 074 l.) | 8 | 7 | — | 2 | 12 | 43 |
| Atelier de parole / TTS (`TTSConfigTab.tsx`) | 2 | — | 16 | — | 5 | 46 |
| Sessions (`SessionsTab.tsx`, 1 365 l.) | — | 1 | — | 1 | 9 | 45 |

**Réglages GM.** Une colonne fixe de 280 px pour les versions, puis un seul bloc qui enchaîne : encadré
« réglage de départ conseillé » (5 lignes), posture, longueur, priorités 0-3, cinématiques pilotées, mode du GM,
repères de temps, cadre commun et ses 4 textes, posture soutien, personnages actifs, timeout, contexte du projet,
questions ouvertes, ouverture, tolérance, faux statut, instructions complémentaires, aperçu « Ce que reçoit le GM »,
puis « Test sans effet réel ». Le code classe déjà chaque réglage par niveau (`Hint level` : 5 « essentiel »,
7 « secondaire », 4 « expert ») mais l'écran n'en tient pas compte : tout est déplié au même niveau.

**Cinématiques (capture).** Dans « Règles de déclenchement », sept réglages de nature différente tiennent sur
deux lignes (mode, son en dB, phrase repère, smartphone, mode test), puis un bloc « Réglages de test
(temporaires) » en pointillés, puis la fréquence sur une ligne séparée, puis Réinitialiser / Enregistrer en bas
à droite. L'interrupteur principal « Cinématiques actives » est perdu en haut à droite. Le catalogue empile
ensuite une explication « Description IA » de trois lignes, un interrupteur et un bouton désactivé, avant la
première vidéo. Extraits reprend le même composant et les mêmes défauts.

**Réglages personnages.** Les axes de l'état du personnage (`CharacterStateEditor.tsx`) mettent deux curseurs
par ligne dans une grille `3rem 1fr 3rem 1fr` avec `gap-2` : curseurs et valeurs se touchent, le radar flotte à
côté sans alignement.

**Textes.** Beaucoup de phrases visibles expliquent le fonctionnement interne (« Un seul directeur post-tour,
versionné et hors du chemin personnage → voix », « Fixé par session (version publiée) »…). Utiles une fois,
elles alourdissent chaque visite.

## Principes communs (s'appliquent à tous les lots)

1. **Pleine largeur desktop** : conteneur admin jusqu'à ~1 800 px (`max-w-[1800px]`), grilles en 2 ou 3
   colonnes à partir de 1 280 px. Mobile non visé, mais rien ne doit casser.
2. **Un même gabarit par panneau** :
   - en-tête : titre, une phrase d'usage maximum, état en pastilles (« Actif », « Brouillon v12 »…),
     interrupteur principal du panneau à côté du titre ;
   - **Essentiel** : déplié, ce qu'on touche à chaque test ;
   - **Réglages fins** : replié, avec le nombre de réglages modifiés par rapport au défaut ;
   - **Expert / test temporaire** : replié, signalé comme tel.
   Le classement suit les niveaux `essentiel / secondaire / expert` déjà présents dans le code.
3. **Sections par enjeu**, jamais par ordre d'ajout : chaque section répond à une question (« Quand une
   cinématique part-elle ? », « À quel rythme ? », « Comment le personnage se comporte-t-il ? »).
4. **Une seule barre d'actions par panneau**, collante en bas de l'écran quand il y a des changements :
   « N changements · Réinitialiser · Enregistrer ». Actions secondaires (Actualiser, Analyser…) regroupées à
   droite de l'en-tête ou dans un menu « … ». Actions destructives à part.
5. **Moins de texte visible** : une ligne d'aide au plus par section ; le reste passe dans l'infobulle `?`
   existante. Pas de phrase d'architecture interne à l'écran.
6. **Espacement** : hauteur de ligne de réglage ≥ 40 px, un curseur par ligne avec libellé à gauche et valeur
   alignée à droite, groupes séparés par un titre de section.
7. **Rien ne bouge côté données** : mêmes clés `admin_settings`, mêmes valeurs par défaut, mêmes URL
   (`/admin/<rubrique>/<page>`, anciens liens toujours acceptés), mêmes `data-testid` quand des tests en
   dépendent.

## Lots

### Lot 1 — Socle commun et Réglages GM

- Composants partagés dans `src/components/admin/layout/` : `AdminPanelHeader`, `AdminSection` (titre,
  une ligne, repli, compteur de modifications), `AdminActionBar` (barre collante). Conteneur admin élargi.
- Réglages GM réorganisé :
  1. **Barre de version** en haut, sur une ligne : sélecteur de version (au lieu de la colonne de 280 px),
     statut, sessions épinglées, Nouveau brouillon, Enregistrer, Publier, Archiver.
  2. **Essentiel** : Mode du GM, Personnages actifs, Cadre commun (activé + posture soutien), Cinématiques
     pilotées par le GM.
  3. **Comportement du personnage** : Ouverture, Tolérance aux dérapages, Faux statut, Repères de temps.
  4. **Textes envoyés** (replié) : Cadre, Présent de l'appel, Exposition film vu / non vu, Contexte du projet,
     Questions ouvertes, Instructions complémentaires, chacun avec son nombre de caractères.
  5. **Expert** (replié) : Posture du directeur, Longueur de la guidance, Priorités d'analyse 0-3, Timeout.
  6. Colonne de droite collante (≥ 1 280 px) : **Test sans effet réel** et **Ce que reçoit le GM**.
  L'encadré « réglage de départ conseillé » devient une aide repliée « Par où commencer ».
- Critère : l'essentiel tient dans un écran 1 920 × 1 080 sans défilement.

**Livré le 11 décembre 2026.** `Enregistrer` reste aussi dans la barre de version ; la barre collante n'apparaît
qu'avec des changements. Le compteur compare au défaut du code (`src/services/gmSettingsChanges.ts`), la barre au
brouillon enregistré. L'état replié est gardé par le panneau pour survivre au rechargement après enregistrement.
Captures : [captures/admin_lisibilite_lot_1](captures/admin_lisibilite_lot_1/) (aperçu hors ligne
`/__preview/gm-settings`, sans donnée réelle).

### Lot 2 — Cinématiques et Extraits

Même composant, même gabarit :
- En-tête : « Cinématiques actives » à côté du titre, Synchronisation Notion en pastille.
- **Quand ça part** : Interrompre / Superposer (+ son sous la voix), Cinématique à la phrase repère,
  Cinématiques sans son sur smartphone.
- **Rythme** : tours avant la 1re, tours entre deux, maximum par session, labels minimum, sur une ligne.
- **Test** (replié, bord pointillé conservé) : Mode test cinématiques, réglages temporaires.
- Barre d'actions collante.
- Catalogue : une barre d'outils (recherche, filtres, « Les plus jouées », Actualiser, menu « IA » qui contient
  l'explication et l'analyse), cartes en 2 colonnes au-delà de 1 600 px, vue liste compacte en option.

**Livré le 11 décembre 2026.** Règles et pastille Notion dans `src/components/admin/video/`, filtres du catalogue dans
`src/services/videoCatalogueFilter.ts` (état d'écran, rien d'enregistré). La barre collante est posée en fin d'écran ;
un panneau qui l'utilise le déclare (`ownBar` de `useUnsavedChanges`) pour que la barre jaune commune ne la recouvre
pas. **Réglages GM ne le déclare pas encore** : les deux barres peuvent s'y superposer (une ligne, à traiter au lot 5).
« Valeurs par défaut » garde l'effet immédiat de l'ancien « Réinitialiser ». Captures :
[captures/admin_lisibilite_lot_2](captures/admin_lisibilite_lot_2/) (aperçu hors ligne
`/__preview/video-triggers`, données factices ; `?scope=extracts` pour Extraits).

### Lot 3 — Réglages personnages et Atelier de parole

- État du personnage : un curseur par ligne, libellé / curseur / valeur alignés, axes groupés, radar de taille
  fixe à droite ; personnages en cartes sur 2 colonnes.
- Atelier de parole / TTS (16 curseurs) : regroupés par effet (rythme, timbre, pauses…), un curseur par ligne,
  réglages experts repliés.

**Livré le 11 décembre 2026.** État du personnage : un bloc par axe, trois curseurs en lignes (nouveau
`SliderRow` dans `admin/layout/`), radar de 260 px qui reste visible à droite, texte envoyé au personnage replié.
Voix : une carte par fournisseur sur 2 colonnes, curseurs groupés par effet, « Réglages experts » repliés. Les
boutons « Enregistrer » par fournisseur laissent place à la barre commune qui existait déjà (pas de `ownBar` : les
voix et les notes d'écoute ont leurs propres brouillons sur les mêmes écrans, deux barres se superposeraient).
« Reset » s'appelle « Valeurs par défaut » (même effet immédiat). Deux comportements antérieurs inchangés, à décider
à part : « Enregistrer le profil » reste cliquable sans modification (il applique aussi le catalogue de voix), et
« Enregistrer les voix » peut être actif dès l'ouverture quand des voix préremplies ne sont pas encore au catalogue.
La page Réglages personnages est un peu plus haute (2 805 px contre 2 486 px, données factices) : prix d'un curseur
par ligne. Atelier : 1 241 px contre 1 515 ; Voix : 2 506 px contre 4 183.
Captures : [captures/admin_lisibilite_lot_3](captures/admin_lisibilite_lot_3/) (aperçu hors ligne
`/__preview/character-voice?screen=characters|workshop|voice`, données factices).

### Lot 4 — Navigation et en-tête

- Rubrique « Expérience » scindée : **Conversation** (Atelier de parole, Orchestration, Réglages GM, Réglages
  personnages), **Vidéo** (Cinématiques, Extraits, Décisions vidéo, Importation vidéo), **Diffusion** (Appareils,
  Langues, Comparer les environnements). Anciennes URL redirigées vers les nouvelles.
- Bandeau SANDBOX intégré à l'en-tête (pastille colorée près du sélecteur d'environnement), une ligne gagnée.
- Une courte description de chaque onglet au survol.

#### Avant : rubriques, onglets et adresses

| Rubrique (`/admin/…`) | Onglets |
|---|---|
| Mon compte (`mon-compte`) | `mode-emploi`, `invitations-de-test`, `comparer-environnements`, `fonctionnement` |
| Données (`donnees`) | `sessions` (+ `/<id>`), `questionnaires` |
| Contenu Notion (`contenu`) | `synchronisation-notion`, `videos`, `embeddings` |
| Personnages (`personnages`) | `editeur` |
| Expérience (`experience`) | `atelier-de-parole`, `orchestration`, `reglages-game-master`, `reglages-personnages`, `appareils`, `langues`, `cinematiques`, `extraits`, `decisions-video`, `importation-video` |
| Qualité (`qualite`) | `alertes`, `latence-et-blocages`, `latences-posthog`, `laboratoire-rag`, `llm-as-judge`, `traces-max` |
| Technique avancée (`technique`) | `configuration-stt`, `configuration-rag`, `configuration-llm`, `configuration-tts`, `configuration-avatar`, `consommation-llm`, `consommation-voix`, `consommation-avatar` |
| Legacy (`legacy`, sur demande) | `validateur`, `metriques-hallucinations` |

#### Table des redirections

| Ancienne adresse | Nouvelle adresse |
|---|---|
| `/admin/experience/atelier-de-parole` | `/admin/conversation/atelier-de-parole` |
| `/admin/experience/orchestration` | `/admin/conversation/orchestration` |
| `/admin/experience/reglages-game-master` | `/admin/conversation/reglages-game-master` |
| `/admin/experience/reglages-personnages` | `/admin/conversation/reglages-personnages` |
| `/admin/experience/cinematiques` | `/admin/video/cinematiques` |
| `/admin/experience/extraits` | `/admin/video/extraits` |
| `/admin/experience/decisions-video` | `/admin/video/decisions-video` |
| `/admin/experience/importation-video` | `/admin/video/importation-video` |
| `/admin/experience/appareils` | `/admin/diffusion/appareils` |
| `/admin/experience/langues` | `/admin/diffusion/langues` |
| `/admin/experience/comparer-environnements` | `/admin/diffusion/comparer-environnements` |
| `/admin/mon-compte/comparer-environnements` | `/admin/diffusion/comparer-environnements` |
| `/admin/experience/fonctionnement` (déjà redirigée) | `/admin/mon-compte/fonctionnement` |

Les autres adresses ne changent pas. Les paramètres (`?env=`, `?session=`…) sont conservés ; les liens
`/admin?tab=<id>` suivent l'identifiant de l'onglet, inchangé.

**Livré le 11 décembre 2026.** La correspondance est dans `src/services/adminNavigation.ts` ; une ancienne adresse est
résolue dès le premier rendu, pour que l'Atelier de parole garde son chargement en lecture seule. Pastille
`environment-badge` dans l'en-tête (pleine et fuchsia en bac à sable, bordée et grise en production, sélecteur bordé de
la même couleur en bac à sable). Descriptions au survol par infobulle native (`title`) sur les rubriques et les
onglets. La marge de droite de l'en-tête est élargie : le bouton Déconnexion recouvrait « Inviter un testeur » à
1 920 px. Le nom des rubriques est mis à jour dans les phrases des écrans, sans autre changement de contenu ; le
commentaire de `supabase/functions/sync-notion` garde l'ancien nom (aucun redéploiement). Vérifié avec une session et
des données simulées, pas sur l'admin connectée. Captures : [captures/admin_lisibilite_lot_4](captures/admin_lisibilite_lot_4/).

### Lot 5 — Tour des autres panneaux

Sessions, Décisions vidéo, Qualité, Technique avancée, Données : application du gabarit et des principes,
panneau par panneau, sans nouvelle fonction.

Diffusion › Langues, remise à plat le 20 décembre 2026 : [plan_admin_langues_lisible.md](plan_admin_langues_lisible.md)
(suite : Diffusion › Appareils).

## Vérification par lot

- `npm run lint`, `npm run test`, tests de navigation admin (`Admin.navigation.test.ts`) verts.
- Captures avant / après sur le serveur local (port 8080, panneau Navigateur connecté en admin) à 1 920 px,
  jointes à la PR.
- Contrôle qu'aucune valeur enregistrée ne change : enregistrer sans modification ne doit produire aucune
  écriture.

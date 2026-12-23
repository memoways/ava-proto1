# Plan : ce qui est au personnage, ce qui est au Game Master

Statut : **proposition, aucun code** (23 décembre 2026). Demande d'Ulrich : « Dans le Game Master, il doit y avoir que
les réglages de ce que fait le Game Master et comment il est réglé lui », avec un travail sur la mécanique, pas
seulement sur l'écran. Écrans correspondants : [maquette V4](maquettes/admin_v4.html), pages Personnages et Game Master.
Plan général : [plan_admin_v2.md](plan_admin_v2.md).

## Ce que fait vraiment le Game Master

Après chaque réplique du joueur, il lit l'échange et rend une décision. Selon sa présence
(`GM_MODE_TEXT`, `src/services/gmSettingsRegistry.ts`) :

| Ce qu'il fait | Off | Léger | Fort |
|---|---|---|---|
| Retenir ce qui s'est dit, suivre la confiance | non | oui | oui |
| Faire évoluer l'état du personnage (cinq traits) | non | oui | oui |
| Lancer une cinématique, proposer la fin | non | oui | oui |
| Conseiller le personnage, proposer un état de parole, rappeler les sujets déjà abordés | non | non | oui |

En Off, l'appel se termine au minuteur. En production et dans les quatre sandbox, il est sur Fort (relevé du
23 décembre, lecture seule).

## Ce qui est mélangé aujourd'hui

**1. Deux interrupteurs pour « ce personnage peut être appelé ».**

- Personnages : `character_runtime_profiles.enabled`. La grille du joueur lit celui-ci, mais **pour Emma seulement** : Max
  y est toujours affiché, Ava et Léo y sont toujours fermés, en dur (`src/components/prd4/CharacterSelectScreen.tsx:54`
  et `:67`).
- Game Master : `activeCharacters`, dans chaque version. Le rappel et le raccourci d'appel le lisent en plus
  (`src/pages/IndexPRD4.tsx:4420` et `:4487`, `src/services/callShortcut.ts:23`). Le serveur ne le lit pas.

C'est un piège, pas seulement un doublon. Si l'on retire Emma de la version sans la désactiver dans Personnages, la
grille la propose et le premier appel de la partie passe. Mais tout appel suivant vers elle échoue avec un message
d'erreur : la rappeler, ou passer de Max à Emma (`src/pages/IndexPRD4.tsx:1510` et `:4487`).

Second piège, du même ordre : si l'on met **Max** sur « Inactif » dans Personnages, sa carte reste affichée et le joueur
qui l'appelle tombe sur une erreur (`src/pages/IndexPRD4.tsx:1777`).

Aujourd'hui personne ne tombe dedans : dans les cinq environnements, les deux listes disent « Max et Emma », et aucune
version, publiée, brouillon ou archivée, n'a une liste partielle.

**2. L'ouverture du personnage est réglée à quatre endroits.**

| Réglage | Où il est lu | Portée actuelle |
|---|---|---|
| Attitude au départ (`frame.posture`) | texte envoyé au personnage et au Game Master | les quatre personnages, par version |
| Vitesse à laquelle il se confie (`guardrails.opennessPace`) | **seulement** le texte du Game Master : rien en Off ; en Léger son conseil ne part pas, il ne joue plus que sur l'évolution de l'état | les quatre personnages, par version |
| Trait « Ouverture » (`state_profile`) | texte envoyé au personnage, évolue pendant l'appel | un personnage, sans version |
| Longueur des réponses (`SPEECH_PACE`) | code, limite de phrases et de mots | les quatre personnages, sans version |

Max et Emma ne peuvent donc pas avoir une attitude de départ ou une vitesse différentes, et rien ne dit lequel des quatre
réglages l'emporte quand ils se contredisent.

## Ce que la maquette règle déjà, sans toucher au jeu

- **Un seul interrupteur**, dans Personnages. Il n'y a plus de liste de personnages dans Game Master.
- **Tout ce qui décrit le personnage passe dans Personnages**, onglet « Attitude et parole » : cadre de l'appel, attitude,
  vitesse à laquelle il se confie, longueur des réponses, repères de temps, consignes film vu ou non vu.
- **Game Master ne garde que lui-même** : sa présence, ce qu'il a le droit de faire, sa réaction quand le joueur dérape,
  ses conseils, ce qu'il doit savoir, ses priorités, son délai.

Les clés, les valeurs et le mode d'enregistrement ne changent pas. Ces réglages restent dans la version du Game Master en
base ; l'onglet « Attitude et parole » le dit, et y mène pour publier.

## Chantier de mécanique proposé

| Lot | Ce qui change | Effet sur le jeu | Quand |
|---|---|---|---|
| **M1. Un seul interrupteur dans le jeu** | Le rappel et le raccourci ne lisent plus `activeCharacters`. Le champ reste en base, plus lu. La grille du joueur suit l'interrupteur de Personnages pour Max comme pour Emma. Même correction dans l'alerte vidéo et la comparaison d'environnements. | Aucun aujourd'hui, les deux listes étant identiques. Le piège disparaît. | Avant d'ouvrir Ava et Léo. Petit lot, possible avant Soleure si Ulrich le demande. |
| **M2. Attitude et vitesse par personnage** | Chaque personnage peut avoir les siennes. Sans réglage propre, il garde la valeur commune actuelle. | Aucun tant que rien n'est réglé. | Après Soleure. |
| **M3. Une seule logique d'ouverture** | Un ordre clair entre les quatre réglages : le personnage a son point de départ et sa vitesse, le Game Master fait évoluer, la longueur suit. | Oui, voulu. À écouter avec Romed avant de valider. | Après Soleure, après M2. |
| **M4. Protection des brouillons** | Deux personnes sur le même brouillon ne s'effacent plus. | Aucun. | Avec la page Game Master (lot 5 de l'admin). |

La « courbe d'expérience » du Game Master est déjà cadrée à part, sans code :
[cadrage_courbe_experience_gm.md](cadrage_courbe_experience_gm.md). Elle vient après M3.

### Points techniques à respecter

- **M1** : ne pas toucher `availability` dans le registre, ni `CALLABLE_CHARACTERS`. Ce sont eux qui gardent Ava et Léo
  fermés dans le jeu, avec la grille du joueur (`CharacterSelectScreen.tsx:67`), à ouvrir dans le lot qui les activera.
  Tests à ajouter : profil actif et version sans ce personnage, le rappel aboutit ; Max inactif, sa carte est fermée.
- **M2** : ne pas ranger ces valeurs dans `state_profile`. Une valeur non vide y active l'état du personnage
  (`normalizeStateProfile` rend « rien » seulement si la colonne est vide), et l'enregistrement actuel efface toute clé
  inconnue. Piste recommandée : une clé d'`admin_settings` par environnement, une entrée par personnage, lue au début de
  la partie et figée jusqu'à la fin, avec repli sur la version. Aucune migration.
- **M2 et M3** : comparer avant et après sur des parties rejouées, dont une partie réservée ; puis une écoute humaine.

## Décisions attendues d'Ulrich

1. M1 avant ou après Soleure ? Recommandation : après, sauf si Ava ou Léo doivent ouvrir au festival.
2. Accord sur le principe de M2 et M3, à cadrer avec Romed après le festival.

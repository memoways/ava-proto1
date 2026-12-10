# Souvenirs et extraits vidéo — cadrage D3 (lot 3.1)

Date : 4 décembre 2026. Code lu sur `fa52a07c`. Cadrage seul : aucun code, aucune migration, aucune
écriture dans les bases Notion « Caractères » ou « Vidéos AVA », production intacte.
**Schéma et règle de choix validés par Ulrich le 4 décembre 2026 (les 4 points de la section 7).**
Tâche : [Synchroniser les champs souvenir des extraits vidéo](https://app.notion.com/p/d4962322e59582c092cc01275deaf40d).

But : quand un souvenir est évoqué dans la conversation, choisir l'extrait du film qui lui correspond.

Dans ce document, « Ava » désigne le personnage ou la base « Vidéos AVA », jamais le projet.

## 1. État constaté

- Base « Vidéos AVA » (`collection://009ca428-f888-43f4-a1ef-6c8dbefd6967`) : le champ texte
  **« Timeline »** porte une référence de souvenir par ligne (`SOUVENIR MAX J-1.11`). Il n'a pas de
  description dans Notion.
- 37 extraits « En ligne » (31 parlés, 6 silencieux), 33 avec « Timeline ».
- `sync-notion` ne lit pas ce champ, `video_triggers` n'a pas de colonne pour lui, la sélection vidéo
  n'utilise pas les souvenirs.
- Les souvenirs sont dans les pages Max et Emma, un titre `### SOUVENIR <NOM> <id> / lieu / moment — titre`
  chacun, et un morceau d'embeddings par souvenir (`_shared/notionPageContent.ts`). Les lignes
  d'embeddings sont remplacées à chaque synchro : la clé stable est la référence lue dans le titre,
  pas l'identifiant de ligne.
- Le champ « timeline » des fiches personnages n'a aucun rapport.

## 2. Vérification des références (lecture seule, 4 décembre)

Pages lues : Max (`ef4cfaa6-70e3-4e87-9b9e-079815fd0cd9`, 124 souvenirs) et Emma
(`dfcc15f8-9d37-45f7-8c84-d0c24a4288cf`, 122), aucun identifiant en double.

**70 références (39 Max, 31 Emma, 66 distinctes) dans 33 extraits : aucune absente.**
Le préfixe de chaque référence figure dans « Personnages » (ou « Tous »).
La cohérence du contenu n'a été contrôlée que sur les titres, et sur le texte de quelques souvenirs.

### Écarts et remarques

| Extrait | Constat | Suite proposée (Romed) |
|---|---|---|
| « Anne pense que Peter la protège pour lui » | Référence `MAX J-2.03` (sourire gêné, puis silence). Anne se demande si Peter la protégeait pour elle ou pour lui dans **`MAX J-2.04`**. Erreur probable. | Corriger ou compléter « Timeline ». |
| « Max découvre l'homme inconnu sous l'abri effondré » | Cite aussi des scènes d'aveu (`MAX J-3.19`, `EMMA J-3.20`) après la découverte (`J-3.16`). | Confirmer que c'est voulu. |
| « Max découvre thermos chaud » | Cite la découverte (`MAX J-4.10`) et l'aveu (`J-3.02`). | Confirmer. |
| « news radio » | Seulement `EMMA J-5.07` ; `MAX J-5.06` parle aussi de la radio, mais Max n'est pas dans « Personnages ». | Rien, sauf si Max doit l'avoir. |
| 4 extraits sans référence | « les garçons touchene les seins… », « Léo et Louise ont perdu Ava », « Léo frole la main de Louise », « trois jeunes veulent dormir ensemble ». Personnages Ava et/ou Léo seulement, sans fiches de souvenirs actives. | Rien pour l'instant. |

Références partagées par deux extraits (normal) : `EMMA J-3.25` (deux extraits du cauchemar d'Ava),
`EMMA J-3.20` (« Il faut le dire à Anne », « …sous l'abri effondré »), `MAX J-3.02` et `EMMA J-3.02`
(« thermos chaud », « Max tu devient comme ton père »).

Autre constat qui limite l'usage : **aucun extrait « En ligne » n'a « Transcription vérifiée »**
(les 3 extraits vérifiés en novembre sont archivés). Avec le réglage actuel, aucun extrait parlé ne
peut être montré.

### Relevé complet

M = Max, E = Emma ; P = parlé, S = silencieux.

| Extrait | Dialogue | Références |
|---|---|---|
| Emma regarde Mona protogyne sur son téléphone | P | E J-4.06 · M J-4.07 |
| Anne pense que Peter la protège pour lui | P | M J-2.03 |
| pneu crevé | P | M J-5.05, J-5.06 · E J-5.06 |
| Mona grand frère plutôt | P | E J-5.05 · M J-5.04 |
| Emma rassure Ava qui a fait un cauchemar | P | E J-3.25 |
| protogyne se bat pour l'égalité | P | M J-2.07 |
| Ava annonce qu'elle est un garçon | P | M J-1.11, J-1.12, J-1.13 · E J-1.11, J-1.12, J-1.13 |
| Léo va deuvoir doubler | P | M J-5.19 · E J-5.21 |
| Emma tend le couteau à Max | P | E J-5.19 · M J-5.16 |
| Il faut le dire à Anne | P | E J-3.20, J-3.21 · M J-3.20 |
| Max avoue que Mona est dans un camp | P | M J-2.20 · E J-2.15 |
| Max découvre thermos chaud | S | M J-4.10, J-3.02 · E J-3.02 |
| Emma attaque inconnu qui s'avère être Max | S | E J-5.13 · M J-5.10 |
| Ava ne se souvient plus si l'homme l'a touché | P | M J-3.09 |
| news radio | P | E J-5.07 |
| Max et Emma au lit | P | M J-5.20 · E J-5.23 |
| homme inconnu devant le chalet | P | M J-3.07, J-3.08 · E J-3.10, J-3.11 |
| Emma ne veut pas que ça lui arrive | P | M J-4.17 · E J-4.16 |
| Le virus est la solution pour la planète | P | M J-4.15 · E J-4.14 |
| inconnu sur la route | P | E J-5.09 · M J-5.07 |
| pompe à essence | P | M J-5.03 |
| Léo dit qu'ils devraient rationner la nourriture | P | E J-4.13 · M J-4.14 |
| Max attache l'homme inconnu | P | M J-3.12 |
| Emma apprend que Mona est dans un camps | P | E J-2.09 |
| Max tu devient comme ton père | P | M J-3.02, J-3.03 · E J-3.02, J-3.03 |
| cauchemar Ava | S | E J-3.25 |
| ils voient la maison des voisins | P | M J-4.04, J-4.05 · E J-4.03, J-4.04 |
| Max découvre l'homme inconnu sous l'abri effondré | S | M J-3.16, J-3.19 · E J-3.20 |
| gouttes sur assiette | P | E J-5.17 · M J-5.13 |
| L'homme inconnu était Lise | P | M J-1.04, J-1.05 |
| MAX pense à Mona dans les camps de quarantaine | P | M J-3.24, J-3.25, J-3.26 |
| Max tue un protogyne à l'hôtel | S | M J-2.08 |
| Mona adore être un garçon | P | E J-3.01 |

## 3. Structure minimale

Aucun nouveau champ Notion, aucune nouvelle table.

### Schéma (migration additive, pas encore créée)

```
video_triggers.memory_refs  text[]  not null  default '{}'
```

- Une valeur par ligne de « Timeline », normalisée `personnage:identifiant` : `max:J-1.11`,
  `emma:J-2.15`, `max:permanent.03`, `max:aujourd'hui.01`.
- Le préfixe dit **qui a ce souvenir**. « Personnages » (`metadata.characters`) continue de dire
  **qui est à l'image et à qui l'extrait peut être proposé**. Les deux ne se remplacent pas.
- Aucun texte de souvenir n'est copié. La table est lisible sans connexion (politique de lecture
  publique des migrations) : n'importe qui peut donc voir qu'un extrait est lié à `max:J-2.20`,
  pas ce que contient ce souvenir.

### Lecture de « Timeline »

Fonction pure dans `supabase/functions/_shared/videoMetadata.ts`, partagée avec les tests.

- Tous les segments du texte sont réunis, puis lus ligne par ligne.
- Ligne acceptée : `SOUVENIR` (facultatif, casse libre), nom, identifiant (`J-/M-/S-n.nn`,
  `permanent.nn`, `aujourd'hui.nn`, apostrophe droite ou typographique). Un titre complet collé
  (`… / devant le chalet / jour — …`) est accepté : seul le début compte.
- Doublons retirés, ordre Notion conservé.
- Ligne non reconnue : ignorée, et **signalée** dans le résultat de la synchro (extrait + ligne).
- L'existence du souvenir n'est pas un filtre : les pages personnages peuvent être synchronisées
  après les vidéos. Elle se contrôle à part, en lecture seule (recette du lot 1).

### Synchro idempotente : vides, mises à jour, suppressions

| Cas dans Notion | Effet dans `video_triggers` |
|---|---|
| Lignes ajoutées, modifiées, retirées | La liste est remplacée par celle de Notion. |
| « Timeline » vidée | `memory_refs = '{}'` : les anciens liens disparaissent. |
| Propriété « Timeline » absente ou renommée | Colonne non écrite, valeur gardée, avertissement. |
| Page qui quitte « En ligne » ou supprimée | Ligne retirée (comportement existant, seulement si aucune erreur d'écriture). |
| Deux synchros sans changement | Même résultat. |
| Code déployé avant la colonne | Nouvel essai sans la colonne et avertissement (même mécanique que les colonnes précédentes). |

**Exception validée.** La synchro ne remplace aujourd'hui jamais une valeur par du vide
([règle](synchro_notion_sans_effacement.md), `withoutEmptyValues`). `memory_refs` y échapperait :
la propriété présente et vide se distingue ici de la propriété renommée, et les liens ne sont saisis
que dans Notion. Risque accepté : un champ vidé par erreur retire les liens jusqu'à la
synchro suivante après correction. Sans l'exception, un lien faux ne pourrait pas être retiré.

## 4. Règle de choix

### Principe

Le sélecteur d'extraits existant reste seul juge. Les souvenirs ajoutent une **préférence** : à lien
égal, l'extrait relié au souvenir en jeu passe devant. Ils ne déclenchent jamais seuls une vidéo.
Aucun nouveau déclencheur, aucun appel de modèle en plus.

### « Retrouvé » et « réellement dit »

- **Retrouvé** : le souvenir a été envoyé en entier au personnage pour la réplique en cours
  (`promptSections.souvenirs`, issus de la recherche). Le code le sait avec certitude.
- **Réellement dit** : le code n'a aucun détecteur de ce que le personnage a raconté. La preuve reste
  celle du sélecteur actuel : un lien concret (même lieu, action, objet, événement ou parole) entre la
  question du joueur ou la réplique et l'extrait, confiance d'au moins 0,7, et un apport que la
  réplique ne dit pas.
- Un souvenir retrouvé mais tu ne suffit donc pas : sans lien concret, aucune vidéo.

### Déroulé

1. Filtres existants, inchangés : parcours « film pas vu », extraits activés, fréquence, Nature
   « Extrait du film », média présent, Personnages, pas déjà vu, transcription fiable.
2. Références du tour : celles des souvenirs envoyés au **personnage appelé**.
3. Un candidat est « relié » si ses références et celles du tour ont au moins un élément commun.
   Les références des autres personnages portées par le même extrait sont ignorées.
4. Ordre des candidats : reliés d'abord (meilleur rang de recherche), puis priorité, puis ordre
   actuel. La coupe à 12 candidats vient **après**.
5. Le sélecteur reçoit sur la ligne des candidats reliés la mention « souvenir évoqué », avec la
   consigne : préférer à lien égal, ne jamais choisir sur cette seule mention. Il ne reçoit ni
   identifiant ni texte de souvenir.
6. Contrôles existants de la réponse et de la décision, inchangés.

Le point 4 corrige aussi un défaut lu dans le code : `orderExtractCandidates` ne trie que par
priorité puis position avant de garder 12 candidats (son commentaire parle de mots communs, que le
code ne compte pas). Avec 37 extraits sans priorité, le bon extrait peut ne jamais être proposé.

### Exemple (jouable avec les extraits silencieux)

Le joueur appelle Max : « Qu'est-ce qui s'est passé dans la cuisine de l'hôtel ? »

1. La recherche envoie à Max, entre autres, `SOUVENIR MAX J-2.08` (« La poêle d'Anne, et tes coups
   de fusil »).
2. « Max tue un protogyne à l'hôtel » porte `max:J-2.08` : il passe en tête des candidats avec la
   mention « souvenir évoqué ». Il est silencieux, donc utilisable sans transcription vérifiée.
3. Max répond qu'il a tiré : lien concret (hôtel, coups de fusil), l'image apporte la scène →
   l'extrait se superpose à sa voix, si la réplique est assez longue.
4. Max se dérobe et parle d'autre chose, et la question n'offre aucun lien concret : pas de vidéo.

Autre cas : « Max avoue que Mona est dans un camp » porte `max:J-2.20` et `emma:J-2.15`. En parlant à
Max, seul `J-2.20` compte ; avec Emma, seul `J-2.15`. Cet extrait est parlé : il restera écarté tant
que sa transcription n'est pas vérifiée.

### Cas particuliers

| Cas | Comportement proposé |
|---|---|
| Extrait sans référence | Reste candidat comme aujourd'hui, après les reliés. |
| Extrait déjà vu | Écarté, comme aujourd'hui, même relié. |
| Deux extraits pour le même souvenir | Après le premier, l'autre reste candidat ; le sélecteur refuse ce qui n'apporte rien de plus. |
| Référence d'un personnage absent de « Personnages » | « Personnages » l'emporte, la référence ne sert pas. Aucun cas aujourd'hui. |
| « Personnages » = Tous | Disponible pour tous ; préférence seulement avec les références du personnage appelé. |
| Ava et Léo | Pas de souvenirs actifs : aucun changement pour eux. |
| Vidéo transformée | Hors règle, même avec une « Timeline ». |
| Extrait parlé non vérifié | Écarté si « Transcription vérifiée » est exigée (réglage actuel). |
| Aucun souvenir envoyé ce tour (recherche en échec ou vide) | Comportement actuel. |
| Souvenir raconté au tour précédent | Ne compte pas : seuls les souvenirs de la réplique en cours comptent. |

### Réglable ou codé en dur

| Réglable (Admin › réglages des extraits) | Codé en dur |
|---|---|
| **Nouveau** « Lien avec les souvenirs » : Sans · **Préférence** (défaut) · Condition | Seulement les références du personnage appelé |
| Activer les extraits (inactif par défaut) | Seulement les souvenirs envoyés pour la réplique en cours |
| Fréquence : premier tour, écart, maximum par session | Ordre : reliés par rang, puis priorité, puis position |
| Exiger la transcription vérifiée | 12 candidats au plus, confiance 0,7, lien concret et apport exigés |
| Dans Notion : Timeline, Personnages, Nature, Dialogue, Priorité, Transcription | Aucune vidéo déjà vue, aucune vidéo par défaut |

« Condition » ne propose que des extraits reliés : les 4 extraits sans référence ne seraient plus
jamais montrés, ni rien pour Ava et Léo. C'est pourquoi la préférence est proposée par défaut.

## 5. Tests

**Synchro** (unitaires et `syncNotionPreservation.test.ts`) : extrait sans référence ; références de
plusieurs personnages ; segments multiples, lignes vides, doublons, apostrophe typographique, titre
complet collé ; ligne illisible signalée ; référence inconnue conservée ; mise à jour ; champ vidé
(`'{}'` écrit) ; propriété absente (colonne non écrite) ; colonne absente (repli) ; deux synchros
identiques ; page retirée ; aucun autre champ effacé.

**Choix** (`extractSelection.test.ts`) : relié classé avant la coupe à 12, au-delà du 12e en
position ; rang de recherche ; références d'un autre personnage sans effet ; sans référence
conservé ; Sans / Préférence / Condition ; déjà vu, Nature, Personnages, transcription inchangés ;
aucun souvenir envoyé = ordre actuel ; la mention seule ne fait pas passer un lien faible ; journal.

**Rejeu et recette** : ajouter au corpus `docs/eval/extraits_selection_corpus.json` des cas avec
souvenirs (`npm run eval:extracts`, payant, coût annoncé) ; aucun nouveau déclencheur ; non-régression
des cinématiques. La pertinence à l'écoute reste une recette humaine.

## 6. Lots

| Lot | Contenu | Fin du lot |
|---|---|---|
| 1 — Synchro | Lecture de « Timeline », migration additive, `sync-notion`, types, tests. Après fusion, avec accord : SQL collé dans le chat Lovable (la synchro n'applique pas les migrations), redéploiement de `sync-notion`, resynchro des vidéos sur sandbox-ulrich. | Relu en base : 33 extraits, 70 références, aucune absente des souvenirs synchronisés. Aucun changement pour le joueur. |
| 2 — Choix | Références des souvenirs envoyés remontées par le tour, ordre avant coupe, mention au sélecteur, réglage, journal (références en jeu, extrait relié ou non), rejeu. | Qualité et CI vertes ; extraits toujours désactivés par défaut. **Livré le 5 décembre** ([détail](#lot-2--livré-5-décembre-2026)) ; rejeu payant non lancé. |
| 3 — Recette sandbox | Commune avec le [lot 4 des extraits](prompt_reprise_extraits_film_lot_4.md) : activer sur sandbox-ulrich, écouter, mesurer. | Constat écrit, non fait signalé. **Fait le 5 décembre au micro simulé** ([constat](constat_recette_souvenirs_extraits_lot_3.md)) ; écoute à l'oreille et recette humaine non faites. |

En parallèle (Romed, [tâche 3.2](https://app.notion.com/p/03362322e595831f95840164fde28873)) :
`J-2.03`/`J-2.04`, confirmation des deux remarques, vérification des transcriptions
([qualification](https://app.notion.com/p/47762322e59583d18d1c815672d90bbf)). Sans cette dernière,
seuls les extraits silencieux sont montrables.

### Lot 2 : livré (5 décembre 2026)

- Chaque souvenir envoyé donne sa référence, lue dans son titre « ### SOUVENIR » avec le lecteur de « Timeline »
  (`src/services/memoryReferences.ts`). La trace légère du tour la porte (`souvenirRefs`).
- Seules les références du personnage appelé comptent ; ordre reliés (rang de recherche), priorité, position,
  puis coupe à 12. Le sélecteur ne reçoit que « souvenir évoqué » et sa règle, ajoutée uniquement quand un
  candidat est relié : sans souvenir, son message est inchangé.
- Admin › Expérience › Extraits : « Lien avec les souvenirs » Sans / Préférence (défaut) / Condition.
- Journal des décisions : références en jeu, extraits reliés, extrait choisi relié ou non ; une ligne dans
  Admin › Décisions vidéo. Motif « aucun extrait relié à un souvenir en jeu » en Condition.
- **Limite** : seule la variante de prompt `optimized_v3` sait quels souvenirs sont envoyés. C'est celle de
  `sandbox-ulrich` (relevé du 30 novembre) ; le défaut du code reste `legacy`. Avec une autre variante, la
  préférence ne fait rien et « Condition » ne propose aucun extrait.
- Rejeu : 5 cas avec souvenirs ajoutés au corpus, `--memory off|preference|required`. Non lancé (payant).
  Les 12 anciens cas visent les 3 extraits archivés : à remplacer avant de lire un taux global.

### Lot 3 : recette sandbox (5 décembre)

Rejeu et 5 appels courts au micro simulé. Décision d'Ulrich : extraits activés, la vidéo transformée attend
l'extrait. L'exemple de la section 4 ne retrouve pas `max:J-2.08` : l'extrait est choisi sans la préférence.
[Constat](constat_recette_souvenirs_extraits_lot_3.md) · [reprise lot 4](prompt_reprise_souvenirs_extraits_video_lot_4.md).

### Lot 4 : justesse (5 décembre)

Un extrait exige désormais un mot concret commun avec la question ou la réplique (la « confiance 0,85 » ne suffit
plus, mots vagues exclus) : la ligne « lien concret » de la section 4 se lit ainsi. Écartées listées par titre.
`max:J-2.08` : problème de vivier de recherche, à mesurer. [Constat](constat_justesse_extraits_lot_4.md) ·
[reprise lot 5](prompt_reprise_souvenirs_extraits_video_lot_5.md).

### Lot 5 : mesure de la recherche (5 décembre)

Vivier 11 contre 30 mesuré sur 93 vraies questions ; 30 proposé sur sandbox-ulrich, rien changé. Recette humaine
non faite, extrait parlé non essayé. [Constat](constat_recherche_souvenirs_lot_5.md) ·
[reprise lot 6](prompt_reprise_souvenirs_extraits_video_lot_6.md).

### Lot 6 : vivier à 30 et appel d'écoute (5 décembre)

Vivier à 30 sur sandbox-ulrich seulement. Un appel d'Ulrich : silencieux satisfaisants, aucun parlé faute de
transcription vérifiée, scène de l'abri en retard, souvenirs du sujet souvent au tour suivant. Recette humaine non
faite. [Constat](constat_recette_souvenirs_extraits_lot_6.md) · [reprise lot 7](prompt_reprise_souvenirs_extraits_video_lot_7.md).

### Lot 7 : au tour de la question (5 décembre)

Recherche fusionnée livrée en réglage désactivé par défaut, publiée puis activée sur sandbox-ulrich seul. Extraits silencieux :
4 s pour démarrer. Vidéos synchronisées par Ulrich, écart entre extraits 1 sur sandbox-ulrich seul. Parlé non
essayé, recette humaine non faite. [Constat](constat_requete_et_demarrage_lot_7.md) ·
[reprise lot 8](prompt_reprise_souvenirs_extraits_video_lot_8.md).

### Lot 17 : souvenirs dans l'onglet Extraits (7 décembre)

Texte de chaque souvenir « Timeline » dépliable sous la vidéo, aide « phrase repère » corrigée. Aucun lot suivant
identifié. [Constat](constat_souvenirs_dans_onglet_extraits_lot_17.md).

## 7. Validé par Ulrich (4 décembre 2026)

1. **Schéma** : une colonne `video_triggers.memory_refs` au format `max:J-1.11`.
2. **Champ vidé** : « Timeline » vide efface les références (exception à la règle sans effacement).
3. **Règle** : préférence par défaut, réglage Sans / Préférence / Condition.
4. **Portée** : seuls les souvenirs envoyés au personnage appelé pour la réplique en cours.

Les quatre points sont acquis. Le lot 1 est livré et vérifié en base le 4 décembre ; les opérations Lovable
(SQL, redéploiement, resynchro) gardent leur accord propre.

## 8. Lot 18 (10 décembre 2026) : un souvenir, un code, ses extraits

Approuvé par Ulrich le 10 décembre, après le [constat](constat_extraits_hors_sujet_20261210.md). **Remplace la règle
de choix de la section 4** (lien en préférence ou condition, mot commun, chronologie).

1. La réplique écrite, un petit modèle désigne un seul souvenir raconté parmi ceux envoyés (texte joint), ou aucun.
2. Seul un extrait dont la « Timeline » porte exactement ce code peut être montré ; priorité puis ordre du catalogue.
3. Rien d'autre ne choisit un extrait : le pool cinématique les exclut quels que soient les réglages.

Prérequis : les consignes `optimized_v3` (actives dans les cinq environnements) ; avec une autre variante, les
souvenirs envoyés ne sont pas connus et aucun extrait ne sort. Déterministe : l'étape 2. L'étape 1 reste un jugement de modèle (citation de la réplique obligatoire, confiance
minimale). Réglables : activation, espacements, maximum, moment, transcription vérifiée (back-office) ; codes de
chaque extrait (Notion, par Ulrich). Non traité, lots séparés : Max se répète ; Max sait qu'une vidéo a été vue.

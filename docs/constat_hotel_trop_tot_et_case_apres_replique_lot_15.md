# Constat — l'hôtel encore trop tôt, et la case « Après la réplique » (souvenirs et extraits vidéo, lot 15)

7 décembre 2026. Lot sans code : aucune écriture dans Vidéos AVA ni Base Caractères, aucun réglage modifié par l'agent,
aucune migration, Edge Function ni publication.

## 1. Publication et réglage

Site relu : `data-commit-sha="c4b387936d92ae6f67bdfbdc5f22ece07a912785"`, qui contient le lot 14.

À la lecture des deux appels, l'admin affichait pour sandbox-ulrich « Moment d'un extrait silencieux » = **« Pendant la
parole »**, contrairement à ce que disaient les constats des lots 13 et 14. Date et cause du changement non établies. En
« Pendant la parole », le calage du lot 14 ne s'applique pas aux extraits. Ulrich l'a ensuite passé sur **« À la phrase
repère »** (relu à l'écran). Non réécouté depuis.

## 2. Les deux essais d'Ulrich (07.12 13:39, « raconte-moi l'hôtel »)

Dans les deux, l'extrait « Max tue un protogyne à l'hôtel » est joué.

| Essai | Repère choisi (journal) | Avec « À la phrase repère » (estimation au texte, 15 caractères/s) |
|---|---|---|
| un tour | « On est arrivés devant l'hôtel » | image après la toute première phrase |
| six tours | « un homme roux est apparu avec un pistolet » | phrase finie vers 33 s sur 38 ; attente plafonnée à 20 s (`CUE_START_MAX_DELAY_MS`), image vers 21 s |

La réplique du second essai ne raconte pas la mort que l'image montre. Aucun calage sur une phrase ne protège cette vidéo.

## 3. Décision d'Ulrich

- Le réglage général reste **« À la phrase repère »** : la plupart des extraits silencieux marchent pendant la parole. Ne pas
  passer la sandbox sur « Après la réplique ».
- Ajouter une **case par vidéo « Après la réplique »** : cochée, l'extrait joue quand le personnage a fini de parler et avant
  que le joueur puisse répondre. Exception au réglage général. Imperfections restantes acceptées.

## 4. Faisabilité des autres demandes (lecture du code, rien codé)

**Souvenirs dans l'onglet Extraits : possible, sans migration.** Les références viennent déjà de la propriété Notion
« Timeline » (`video_triggers.memory_refs`, forme `max:J-1.11`). Le texte se retrouve dans `embeddings` par l'en-tête
« ### SOUVENIR » (`src/services/memoryReferences.ts`) ; l'admin lit déjà cette table. Un volet dépliable sous chaque extrait
suffit. À vérifier : souvenir découpé en plusieurs fragments, référence sans texte indexé.

**Qui parle dans la transcription : utile pour les extraits parlés, sans code.** La transcription accepte déjà « un locuteur
et deux-points » par ligne ; l'IA écrit « Voix 1 » quand elle n'est pas sûre. Ulrich peut mettre les noms dans « Transcription »
(Notion), puis synchroniser. Le personnage reçoit au tour suivant au plus 420 caractères de ce qui a été dit.

**Granularité réplique par réplique, synchronisée à l'image : non recommandée.** La vidéo est choisie après l'écriture de la
réplique : le personnage ne peut pas savoir pendant qu'il parle ce qui sera montré. Au tour suivant, il sait déjà qu'un
extrait a été vu (titre, description ; pour un parlé joué après la réplique, ce qui y est dit).

## 5. PR #418 (brouillon, non touchée)

Vrai défaut distinct : sans aucun son après 10 s, la vidéo calée part quand même. Seul conflit : CHANGELOG. Proposition à
approuver : reprendre son correctif dans le lot 16, puis la fermer.

## 6. Suite

Lot 16 : la case « Après la réplique » ([prompt](prompt_reprise_souvenirs_extraits_video_lot_16.md)). Ensuite, lot 17 : les
souvenirs dépliables dans l'onglet Extraits.

## 7. Validations

Lot documentaire : relecture du diff et CI `regression-gates` de la PR.

# Extraits absents après une reprise, et souvenirs d'un autre jour : constat du 10 décembre 2026

Lecture seule de la session `215eba71-d872-4026-8fc7-ad910588c5db` (`sandbox-ulrich`, Max, français, film pas vu),
deux appels le même jour. Aucun code, aucun réglage, aucune écriture Notion. Signalé par Ulrich : plus aucun extrait
au dernier appel, alors que Max raconte le retour d'Ava et Emma qui la prend dans ses bras ; et Max mélange
« hier devant le chalet » avec un autre jour.

## 1. Le lot 18 fonctionne, le second appel n'a jamais cherché d'extrait

| Appel | Heure (UTC) | Événements vidéo (`experience_events`) | Extrait montré |
|---|---|---|---|
| 1 (`36cac680`) | 11:35–11:37 | 17, à chaque tour | « homme inconnu devant le chalet », souvenir `max:J-3.08` désigné, citation exacte |
| 2 (`712234a8`, « returning ») | 12:30–12:34 | **aucun**, même pas un refus | aucun |

Au premier appel, le choix du lot 18 marche comme prévu : un souvenir désigné, son code, son extrait. Au second, ni
le sélecteur d'extraits ni celui des incrustations n'a écrit une seule ligne, alors que plusieurs tours racontaient
le passé (ce qui écrit au moins un refus « overlay_past_recount »). Cette absence totale de lignes est le signe d'une
page rechargée puis d'une session reprise (le second appel a été rouvert depuis la grille, 53 minutes plus tard).

**Cause (code relu)** : les réglages d'extraits et de vidéos ne sont lus que quand une session **commence**
(`src/pages/IndexPRD4.tsx`, `loadVideoTriggerSettingsFromDB` et `loadExtractSettingsFromDB`, vers la ligne 1473).
Une session **reprise** (vers la ligne 1280, `fetchResumablePRD4Session`) ne les relit pas : ils restent aux valeurs
du code, extraits **désactivés** (`extractDefaults.ENABLED = false`) et présentation « interrupt » au lieu
d'« overlay ». Les deux chemins se taisent alors sans rien journaliser. Défaut présent depuis le lot 2 des extraits,
pas introduit par le lot 18 ; il apparaît dès qu'on reprend une session après un rechargement.

**Corrigé au lot 20** : une seule fonction charge les deux réglages, au démarrage et à la reprise ; le rappel depuis
la grille n'est possible qu'après l'un des deux, dans la même page. Extraits désactivés et film pas vu : une ligne
« extraits désactivés » par réplique.

**Mode d'appel (voix seule au second appel) : autre cause, non corrigée.** Le « signe » écrit d'abord ici était faux :
tout appel rouvert depuis la grille est en voix seule, par choix de code (`activateTTSFallback('grid_call')`,
[plan avatar par personnage](plan_avatar_video_par_personnage.md)). Un appel encore ouvert puis repris après
rechargement est aussi en voix seule : la reprise n'ouvre pas de salle vidéo (`prepareCall` n'est appelé que pour une
session neuve). Rendre la vidéo dans ces deux cas est un lot à part, à décider (coût et délai d'ouverture d'une salle).
La reprise ne relit pas non plus le niveau de compression des fiches : sans effet aujourd'hui (réglé sur « full »,
la valeur par défaut).

## 2. Même avec les réglages, le moment « Emma prend Ava dans ses bras » n'a pas d'extrait codé

Souvenirs envoyés à Max au second appel, et l'extrait qui porterait leur code :

| Tour | Ce que Max raconte | Souvenirs envoyés | Extrait au code |
|---|---|---|---|
| 24 | Ava revient de la forêt, Emma la prend dans ses bras, Max lève le fusil | J-1.15, J-1.14, J-1.17 | aucun |
| 26 | (coupé par le joueur) | J-1.11, J-1.12, J-1.15 | « Ava annonce qu'elle est un garçon » |
| 28 | Les boîtes de conserve, Emma serre Ava, le fusil | J-1.06, **J-1.11**, J-1.07 | « Ava annonce qu'elle est un garçon » |
| 30 | Juste avant : le carnage | J-1.14, **J-1.13**, J-1.07 | idem (J-1.13), mais réplique sur J-1.07 à J-1.10 |
| 32 | Ava sort de la forêt, Emma la prend dans ses bras | J-1.07, J-1.09, J-1.10 | aucun |

Le seul extrait de ce moment, « Ava annonce qu'elle est un garçon », porte `max:J-1.11`, `J-1.12`, `J-1.13`. Le
souvenir de l'étreinte est `max:J-1.15` (« Ava, déjà garçon, était en train de contaminer Emma ») et, côté Emma,
`emma:J-1.14`. Aucun extrait ne porte ces codes. Avec les réglages chargés, le tour 28 aurait très probablement
montré l'extrait ; les tours 24 et 32 non. **À trancher par Ulrich** : si cette vidéo montre aussi l'étreinte,
ajouter `max:J-1.15` (et `emma:J-1.14`) à sa « Timeline » dans Notion ; s'il existe un autre plan de l'étreinte, le
coder.

## 3. Max raconte un autre jour quand on lui demande « hier »

Premier appel, tours 4 et 5. « Comment ça se fait que tu avais un fusil » : la recherche envoie `max:J-3.08`
(« Papi a donné son fusil à Léo », **il y a trois jours**). Puis « Il s'est passé quoi, raconte-moi » : Max enchaîne
sur ce souvenir (« Léo est sorti du chalet et s'est jeté contre moi ») comme si c'était la suite d'hier. L'extrait
montré ensuite est juste pour la réplique (`J-3.08`), mais la réplique elle-même a changé de jour. Même dérive à
l'appel `f014f1db` du matin.

Ce qui la permet :

- Deux scènes très proches dans les souvenirs : Max **arrive en courant devant le chalet** et trouve une arme
  braquée, une fois il y a trois jours (`J-3.07`, Emma tient un homme en joue ; `J-3.08`, le fusil de Papi) et une
  fois hier (`J-1.06`, Agotha braque Emma). Mêmes mots : chalet, fusil, arriver en courant.
- La recherche de souvenirs est purement sémantique : « hier » dans la question n'oriente pas vers les souvenirs
  `J-1`, et une relance (« raconte-moi », « et puis après ») ne garde pas le jour du récit en cours.
- Chaque souvenir dit pourtant son jour (titre « ## Hier, jour 4… », ligne « Quand : il y a trois jours… ») et son
  code (`J-1` = hier, `J-3` = il y a trois jours) : l'information existe, rien ne s'en sert pour choisir.

## Ce qui reste à faire (deux lots)

- **Lot 20, petit (fait)** : relire les réglages d'extraits et de vidéos à la reprise d'une session, et tracer une ligne
  quand les extraits sont désactivés. [Prompt](prompt_reprise_extraits_reprise_session_lot_20.md).
- **Lot 21** : quand la question nomme un jour (« hier », « avant-hier », « il y a trois jours »…), et tant que le
  récit continue, les souvenirs envoyés viennent de ce jour. Déterministe, à partir du code `J-n`.
  [Prompt](prompt_reprise_chronologie_souvenirs_lot_21.md).
- Notion, Ulrich : codes de l'étreinte (section 2).

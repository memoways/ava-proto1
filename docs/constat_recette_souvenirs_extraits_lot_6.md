# Vivier à 30 et appel d'écoute d'Ulrich — souvenirs et extraits (lot 6), constat

Date : 5 décembre 2026. Aucun code modifié. Aucune écriture Notion, aucune migration ni Edge Function, aucune
publication, aucune production. **La recette humaine avec des personnes n'ayant pas vu le film n'est toujours pas
faite** (pas de testeurs, Ulrich, 5 décembre).

## 1. État relu avant changement

- `proto1.parle-a-ava.com` servait `c0efb28c` avant l'appel, et sert `5637cc5d` à la clôture (publication non lancée
  dans ce lot ; le lot 5 ne change aucun comportement).
- `sandbox-ulrich` : extraits activés, « Préférence », transcription vérifiée exigée, 2 tours avant le premier
  extrait et 2 entre deux, `RAG_RETRIEVE_K` 11 (inchangé depuis le 27 novembre).
- Extraits « En ligne » : 31 parlés, 6 silencieux ; **0 transcription vérifiée**, en base comme dans Notion (lecture).

## 2. Changement : vivier à 30

Décision d'Ulrich : 30 sur **`sandbox-ulrich` seulement**. Écrit par le connecteur Lovable sur la seule clé
`RAG_RETRIEVE_K`, relu : Ulrich 30 ; production, Benoît, Julien et Romed 11. Retour : Admin › configuration RAG,
« Vivier de candidats », remettre 11.

## 3. Appel d'écoute d'Ulrich

Session `bc87b3f6-1eac-4056-b64f-394dd8e2ae0c` : Max, parcours « film pas vu », appuyer-pour-parler, 10 répliques.
Emma non appelée. Retour d'Ulrich : « ça fonctionne plutôt pas mal » ; les vidéos sans parole (avec leur son)
fonctionnent ; **aucun extrait parlé** entre les tours ; la scène de l'homme sous l'abri (Peter) est arrivée **un
tour trop tard** ; il faudrait beaucoup plus d'extraits entre les tours de parole.

### Vidéos montrées

| Tour | Sujet | Extrait du film (silencieux) | Vidéo transformée |
|---|---|---|---|
| 2 | Mona | — | « Max perdu dans ses pensées feu de cheminée » |
| 3 | hôtel | « Max tue un protogyne à l'hôtel » | — |
| 4 | abri | aucun (espacement) | aucune (espacement) |
| 5 | « raconter plus » (abri) | « …sous l'abri effondré » choisi, **pas affiché** | — |
| 6 | « c'est qui Peter » | « …sous l'abri effondré » | — |
| 7 | « tué combien » | — | « Max avec son fusil » |
| 8 | thermos | « Max découvre thermos chaud » | — |
| 10 | Emma | aucun | « Max pense avec Emma » |

Tours 1 et 9 : aucune vidéo (premier tour, espacement).

### Pourquoi aucun extrait parlé

À chaque décision d'extrait où les candidats sont examinés, **24 extraits sont écartés « transcription non
vérifiée »** (les parlés proposables à Max) et 9 « réservés à un autre personnage ». « Exiger une transcription
vérifiée » est coché et aucun parlé ne l'est. Ils n'atteignent jamais le sélecteur.

Au tour 10 (« je devenais comme mon père »), l'extrait parlé « Max tu devient comme ton père »
(`max:J-3.02`, `J-3.03`, deux souvenirs envoyés à ce tour) aurait été candidat. Le choix qu'en aurait fait le
sélecteur n'est pas connu.

Proposé puis **refusé par Ulrich (« ne rien changer »)** : décocher l'exigence et passer l'écart à 1 sur
`sandbox-ulrich`. Les transcriptions automatiques lues en début de texte contiennent des erreurs visibles (par
exemple « Max attache l'homme inconnu » : « Parlons de notre projet de vacance ») : les vérifier reste la voie
retenue. Les autres réglages d'extraits sont inchangés.

Même avec des parlés vérifiés, l'écart de 2 tours limite à un extrait un tour sur deux au mieux.

### Pourquoi la scène de l'abri est arrivée tard

1. Tour 4, question sur l'abri : `extract_spacing` (extrait de l'hôtel montré au tour 3). Le souvenir de l'abri
   (`max:J-3.16`) n'était pas non plus parmi les souvenirs envoyés.
2. Tour 5 : extrait choisi, puis annulé 2,5 s plus tard (`overlay_start_deadline`) : média ou voix pas prêts à
   temps, le journal ne dit pas lequel.
3. Tour 6 : le même extrait démarre en 0,5 s.

Sur les cinq autres vidéos silencieuses lancées dans cet appel, le démarrage a pris environ 1,0 à 2,4 s après la décision :
la marge sous 2,5 s est faible.

## 4. Souvenirs envoyés : un tour de retard observé

Trois souvenirs entiers par réplique. Dans cet appel, le souvenir du sujet demandé arrive souvent au tour suivant :

| Question posée | Souvenirs de ce tour | Au tour suivant |
|---|---|---|
| hôtel (3) | `J-5.01`, `J-1.20`, `J-2.19` | `J-2.08`, `J-2.09`, `J-2.06` |
| abri (4) | `J-2.08`, `J-2.09`, `J-2.06` (hôtel) | `J-3.16`, `J-1.01`, `J-1.02` (abri) |
| thermos (8) | `J-1.10`, `J-2.08`, `J-2.06` | `J-4.10`, `J-3.02`, `J-3.03` (thermos) |

Cause **probable, lue dans le code, non mesurée** : la recherche (vecteur et reclassement) porte sur la question
suivie de « Contexte récent : » et des deux messages précédents, dont la longue réplique du personnage
(`prd4Orchestrator.ts`, `query-rag`). Le vivier à 30 ne corrige pas cela : `J-2.08`, premier à 30 sur la question
de l'hôtel dans la [mesure du lot 5](constat_recherche_souvenirs_lot_5.md), n'a pas été envoyé ici (autre
formulation, autre contexte). La « question seule » n'a pas encore été mesurée.

Souvenirs « J-7 » : aucun parmi les souvenirs entiers des 10 répliques.

## 5. Latence de recherche en appel réel

Durée vue du navigateur (`rag_ms`), `sandbox-ulrich`, depuis le 4 décembre, tous personnages pour la colonne 11.

| | 11 | 30 (cet appel) |
|---|---|---|
| Répliques | 26 | 10 |
| Médiane | 781 ms | 958 ms |
| p90 | 1192 ms | 1199 ms |
| Maximum | 1683 ms | 1484 ms |

Questions et moments différents, petit échantillon : environ 180 ms de plus en médiane, **non concluant**. Coût
réel de l'appel et facture non relus.

## 6. Pas fait

- Recette humaine « film pas vu » ([fiche](recette_humaine_extraits_film_pas_vu.md)) : non faite. L'appel d'Ulrich
  ne la remplace pas.
- Extrait parlé : non essayé (double parole, entrée du joueur pendant l'attente non vérifiées).
- Écoute d'Emma ; comparaison à l'écoute entre 11 et 30.
- Corpus `docs/eval/extraits_selection_corpus.json` **inchangé** : aucune image signalée hors sujet ; les images
  manquées viennent d'un réglage, de l'espacement et du délai de démarrage, pas d'un choix du sélecteur.

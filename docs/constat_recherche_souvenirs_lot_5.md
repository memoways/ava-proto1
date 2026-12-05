# Recherche des souvenirs, 11 contre 30 candidats — souvenirs et extraits (lot 5), constat

Date : 5 décembre 2026. Code de départ `c0efb28c`. Lecture seule sur les sandbox : **aucun réglage modifié**, aucune
écriture Notion, aucune migration ni Edge Function, aucune production. **Rien écouté à l'oreille, recette humaine non
faite.**

## 1. État relu

- `proto1.parle-a-ava.com` sert `c0efb28c` (`data-commit-sha`) ; Lovable au même commit, projet « ready ».
- `sandbox-ulrich` : extraits activés, « Préférence », transcription vérifiée exigée.
- Extraits : 37 (31 parlés, **0 transcription vérifiée** ; 6 silencieux) ; 33 avec références.

## 2. Mesure

`npm run eval:replay:pool` (nouveau, lecture seule) : chaque question réelle est cherchée deux fois avec la vraie
fonction `query-rag` et les réglages en base (`rerank-3`, seuil 0,35, 6 souvenirs), seul `retrieve_k` change.
93 questions de 6 sessions : `sandbox-benoit` 39 (dont les 20 de deux testeurs externes du 4 décembre),
`sandbox-ulrich` 29, `sandbox-romed` 25. 186 recherches, accord d'Ulrich (0,10 $ annoncés, plafond 0,20 $).

| | 11 (actuel) | 30 |
|---|---|---|
| Durée serveur médiane | 443 ms | 505 ms |
| Durée serveur p90 / max | 662 / 896 ms | 599 / 949 ms |
| Durée serveur moyenne | 480 ms | 527 ms |
| Jetons de reclassement estimés (93 questions) | 405 000 | 1 100 000 |
| Coût de reclassement par réplique, au tarif public | environ 0,0002 $ | environ 0,0006 $ |

Coût total estimé : environ 0,08 $ ([tarif Voyage](https://docs.voyageai.com/docs/pricing), 0,05 $ par million de
jetons, probablement dans le quota gratuit). Estimation par les longueurs de texte ; facture non relue.

## 3. Ce qui change

- 72 questions sur 93 reçoivent au moins un souvenir différent ; le premier change 7 fois.
- 143 places sur 558 changent. Rang au vecteur des entrants : 12 à 15 pour 47, 16 à 20 pour 44, 21 à 30 pour 52.
- Les souvenirs « J-7 » passent de 6 envois (6 questions) à 11 (10 questions), y compris sur « Salut Max, comment tu
  vas aujourd'hui » : à regarder par Romed.

### Questions précises, souvenir attendu

**Attendus choisis par l'agent sur les titres, après lecture des résultats** : indicatif, pas un banc indépendant.

| Question (personnage) | Attendu | 11 | 30 (rang au vecteur) |
|---|---|---|---|
| Cuisine de l'hôtel (Max) | `J-2.08` | non | 1er (25e) |
| Thermos encore chaud (Max) | `J-4.10` ou `J-3.02` | non | `J-3.02` 6e (12e) |
| Avec Peter, et après ? (Max) | `J-1.08` | non | 2e (25e) |
| Mona, pourquoi pas venue (Max) | `S-3.01` ou `J-2.20` | non | `S-3.01` 4e (19e) |
| Homme sous l'abri, comment trouvé / mort (Max, 2 questions) | `J-1.01` ou `J-3.16` | oui | oui |
| Cauchemar d'Ava (Emma, 2 fois la même) | `J-3.25` | oui | oui |
| Qu'est devenu Peter (Max) | `J-1.08` | oui | oui |
| Karine (Max, 2 questions) | `J-1.09` | oui | oui |
| Inconnu attaqué de nuit avec la lampe (Emma) | `J-5.13` | non | non |

7 sur 12 avec 11, 11 sur 12 avec 30 ; aucun attendu perdu. Les 20 autres entrants et sortants n'ont pas été jugés un
par un : le détail question par question est dans les rapports
([benoit](eval/vivier_11_30_20261205_benoit.md), [ulrich](eval/vivier_11_30_20261205_ulrich.md),
[romed](eval/vivier_11_30_20261205_romed.md)).

## 4. Proposition (rien changé)

Passer `RAG_RETRIEVE_K` à 30 sur **`sandbox-ulrich` seulement** (Admin › configuration RAG, « Vivier de candidats »),
écouter Max et Emma, puis décider pour les autres environnements. Retour : remettre 11.

Ce qu'on accepte : environ 50 à 60 ms de recherche en plus en médiane, un reclassement environ trois fois plus gros,
et un souvenir sur quatre différent, y compris sur les relances courtes, sans preuve que ces autres changements
améliorent la réplique. 20 candidats ne suffirait pas pour `J-2.08` ni `J-1.08` (25es).

## 5. Appels de testeurs externes du 4 décembre (avant publication des lots 2 à 4)

Deux appels « film pas vu » sur `sandbox-benoit` (`78c8cee7`, `8ce352f4`), relus dans les décisions vidéo. Ce n'est
**pas** la recette : aucune question posée aux testeurs, ancienne version.

- Un seul extrait choisi : « mort Peter » sur « Agotha a tué Peter » (0,98), annulé avant l'image (réplique non
  démarrée à temps) ; une vidéo transformée a ensuite plusieurs fois pris le tour (`extract_video_overlap`, corrigé
  au lot 3).
- Cette vidéo n'est plus dans le catalogue : impossible de juger l'image ni d'en faire un cas. **Corpus inchangé.**

## 6. Limites de la mesure

- Une mesure par question et par vivier ; durées serveur, sans le réseau du joueur.
- Durée du seul reclassement non enregistrée pendant la mesure (champ mal lu par le script, corrigé, non relancé).
- Les résultats en plus qu'une relance de récit demande en direct (souvenirs déjà reçus) ne sont pas rejoués.
- Effet sur les répliques et sur le choix d'extrait non mesuré (aucun modèle appelé).
- Réécriture de requête et « question seule ajoutée au vivier » non essayées.

## 7. Pas fait

- Recette humaine : pas de testeurs aujourd'hui (Ulrich, 5 décembre) ; [fiche](recette_humaine_extraits_film_pas_vu.md).
- Extrait parlé : non essayé, aucune transcription vérifiée.
- Écoute à l'oreille ; changement du vivier ; corrections Notion de Romed (`J-2.03` / `J-2.04`).

# Constat — souvenirs dans l'onglet Extraits (souvenirs et extraits vidéo, lot 17)

7 décembre 2026.

## 1. Livré

- Admin › Expérience › Extraits : sous chaque vidéo, ses références « Timeline » (`memory_refs`) ; chacune déplie le texte
  du souvenir.
- Texte lu dans `embeddings`, profil actif (`rag_index_state`), rattaché par le titre « ### SOUVENIR »
  (`src/services/memoryTexts.ts`). Lu à l'ouverture, avec « Refresh » et après la synchronisation des vidéos.
- Aide « phrase repère », extraits et cinématiques, réécrite selon le code (texte approuvé par Ulrich).

## 2. Cas prévus

| Cas | À l'écran |
|---|---|
| Plusieurs fragments pour une référence | tous, dans l'ordre de la page, « Fragment i/n » ; copies identiques fondues |
| Référence sans texte indexé | « aucun texte indexé », avec ce qu'il faut vérifier |
| Lecture sans erreur mais vide (droits ou index vide) | dit tel quel, les références restent, aucune n'est déclarée absente |
| Lecture refusée avec erreur | message de l'erreur |
| « Timeline » vide | « Aucun souvenir relié » |

## 3. Vérifications

- Serveur local, compte admin, `sandbox-ulrich`, lecture seule : 37 extraits, 33 reliés, 70 références, 70 avec un texte,
  aucune manquante, aucune en plusieurs fragments. Un volet ouvert et relu à l'écran.
- Les cas d'échec et les fragments multiples sont couverts par les tests, pas observés sur les données réelles.

## 4. Limites

- Le texte montré est celui de la dernière synchronisation RAG des personnages, pas la page Notion en direct.
- Un morceau sans titre « ### SOUVENIR » ne peut être rattaché à aucune référence. Le découpage actuel garde un souvenir
  en un seul morceau.
- Non publié. Aucune écriture dans Notion, aucune migration, aucune Edge Function, aucun appel payant.

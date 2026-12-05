# Recette sandbox « film pas vu » — souvenirs et extraits (lot 3), constat

Date : 5 décembre 2026. Code de départ `5114e74a`. Application locale, environnement `sandbox-ulrich`.
**Micro simulé** (voix de synthèse injectée dans la page) : personne n'a écouté à l'oreille, aucune personne
extérieure n'a joué, rien n'est publié.

## 1. État relu avant les essais

- Lovable synchronisé sur `5114e74a`, projet « ready » (le « pending » du relevé précédent est levé).
  Version publiée non relue.
- Extraits : 37 (31 parlés, **0 vérifié** ; 6 silencieux, 5 avec références) ; 33 avec références, 70 références.
- « Activer les extraits » est en base sur les trois sandbox (21 novembre) ; pas d'entrée production.
- Variante de prompt `optimized_v3` partout. Cinématiques de sandbox-ulrich : présentation « superposée ».

## 2. Rejeu hors ligne (`npm run eval:extracts`, avec l'accord d'Ulrich)

Corpus remis à jour : 7 cas visant des extraits archivés retirés, 6 cas sur les extraits silencieux ajoutés
(16 cas : 8 attendent un extrait, 8 n'en attendent aucun), 2 passages.

| Réglage | Extraits attendus trouvés | Réponses « aucun » justes | Latence médiane / p90 / max |
|---|---|---|---|
| Préférence, 16 cas | 16/16 | 12/16 | 1166 / 1374 / 2261 ms |
| Sans, 5 cas avec souvenirs | 6/6 | 4/4 | 1150 / — / 1616 ms |

- **4 faux positifs** : « question vague » → abri (2 fois, 0,78) ; météo → « Emma attaque… » (0,87) ;
  disputes → « Emma attaque… » (0,90).
- Sans et Préférence donnent les mêmes réponses sur les 5 cas avec souvenirs : aucun écart mesurable.
- 42 appels, environ 0,13 $ estimés (au-dessus des 0,10 $ annoncés ; facture non relue).

Défaut trouvé par le rejeu et corrigé : 35 titres vidéo sur 86 sont enregistrés en Unicode décomposé
(« é » en deux caractères). Le contrôle du lien coupait alors les mots et pouvait refuser un lien réel ou
accepter un fragment. Les textes sont recomposés avant découpage (`overlayVideoSelector.ts`).

## 3. Appels réels (5 appels courts, micro simulé)

| Situation | Constat |
|---|---|
| Salutation, question sans lien | Aucun extrait (`extract_first_turn`, `weak_link`). Une vidéo transformée peut passer. |
| « …cuisine de l'hôtel ? », Préférence | « Max tue un protogyne à l'hôtel » choisi (0,99), superposé à la voix (−15 dB), 26 s, retour de l'avatar. **Mais `max:J-2.08` n'a pas été retrouvé** (rejeu des souvenirs : J-3.18, J-2.14, J-2.01, J-5.13, J-2.16, J-2.15) : la préférence n'a joué aucun rôle. |
| Question abri | Extrait relié choisi, superposé, 10 s au tour où il a pu passer. |
| Cauchemar (Emma) | « cauchemar Ava » relié par `emma:J-3.25`. |
| Interruption pendant un extrait | Coupure propre, tour suivant normal. |
| Changement Max → Emma | Normal. |
| Média bloqué | Observé sur une **vidéo transformée seulement** : transition annulée, réplique poursuivie. |
| Condition | Salutation : rien. Hôtel : la voix simulée a perdu « l'hôtel », aucun extrait relié, rien. Cauchemar : extrait relié montré 7,6 s. |
| Extrait parlé | **Non testable** : aucun n'a de transcription vérifiée. |

Latence de sélection des extraits en appel : environ 1,0 à 1,4 s ; décision → image : 0,4 à 2,4 s.
Admin › Expérience › Décisions vidéo : la ligne « Souvenirs en jeu » est lisible en dépliant le tour. Les
vidéos écartées y sont listées par identifiant, pas par titre (non corrigé).

Réglage de sandbox-ulrich : passé en Condition pour deux appels, puis remis en Préférence (clé désormais
écrite en base, même effet que son absence). Aucun autre réglage modifié.

## 4. L'extrait passe devant la vidéo transformée (décision d'Ulrich, 5 décembre)

Les deux sélections partaient en parallèle et la première réponse prenait l'écran. Sur 5 extraits bien choisis
en Préférence, 2 ont été jetés (`extract_video_overlap`) : vidéo transformée à 0,92 s contre abri à 1,20 s ;
à 1,10 s contre « Emma attaque… » à 1,39 s.

Règle codée (aucun réglage) : extraits activés, la vidéo transformée attend la réponse de l'extrait de la même
réplique. Extrait montré → elle est abandonnée (`overlay_extract_priority`, « un extrait du film passe devant »),
aussi en présentation « interruption ». Aucun extrait → elle passe, s'il reste assez de réplique. L'attente est
bornée par le délai de la sélection d'extrait. Parcours « film vu » et extraits inactifs : inchangés.
Les réglages des cinématiques gardent leur sens.

Vérifié en appel : vidéo transformée choisie à 978 ms, retenue ; extrait de l'abri à 1107 ms, à l'image 391 ms
après, 8,7 s.

## 5. Pas fait, ou à traiter

- Écoute à l'oreille par Ulrich ; recette avec des personnes n'ayant pas vu le film ([préparée](recette_humaine_extraits_film_pas_vu.md)).
- Faux positifs des extraits silencieux (4 sur 16 réponses « aucun » attendues).
- Rappel des souvenirs : l'exemple du plan ne retrouve pas `max:J-2.08`.
- Extraits parlés : transcriptions à vérifier (Romed). « Anne pense… » porte probablement `J-2.03` pour `J-2.04`.
- Média en erreur sur un extrait : non observé.
- Publication : aucune.

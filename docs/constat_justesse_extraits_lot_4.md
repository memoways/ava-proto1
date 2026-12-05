# Justesse des extraits — souvenirs et extraits (lot 4), constat

Date : 5 décembre 2026. Code de départ `b5a27ec8`. Environnement `sandbox-ulrich`, application et scripts locaux.
Aucun appel en conversation dans ce lot : **rien écouté à l'oreille, recette humaine non faite.**

## 1. Faux positifs du rejeu : cause

| Cas (aucun extrait attendu) | Extrait montré avant | Ce qui l'a laissé passer |
|---|---|---|
| « plus grand regret… pas là à temps » | Max découvre l'homme inconnu sous l'abri effondré (0,78) | Seul mot commun : « temps », face à « un temps couvert » de la description |
| Météo, brouillard | Emma attaque inconnu qui s'avère être Max (0,87) | Aucun mot commun : exception « confiance ≥ 0,85 ». Au second passage, 0,82 : refusé |
| « Vous vous disputez souvent ? » | Emma attaque… (0,90) | Aucun mot commun : même exception |

Les 6 extraits silencieux n'ont que leur description d'analyse d'image (« Contexte » et « Description » vides).

## 2. Règle retenue (accord d'Ulrich, en deux temps)

Pour les **extraits du film seulement** :

- la question du joueur ou la réplique doit partager au moins un mot concret avec le titre, le contexte, la
  description ou la transcription de l'extrait ; une confiance élevée ne suffit plus ;
- « temps, chose(s), moment(s), fois, jour(s), vie(s), gens, monde » ne comptent jamais ; prénoms et thèmes non plus ;
- les autres contrôles restent : confiance 0,7, citation tirée de ce qui a été dit, citation de la vidéo, apport.

Exemple : « Il fait quel temps ? / Du brouillard » ne montre rien. « Elle reste couchée par terre… Elle a fait un
cauchemar » montre « cauchemar Ava », même si le sélecteur cite la première phrase.

Fixe dans le code, aucun nouveau réglage. Romed peut élargir les liens possibles en remplissant « Description » ou
« Contexte » dans Notion. Les cinématiques gardent leur contrôle (exception à 0,85 conservée).

La première version exigeait le mot **dans la citation** : le rejeu a perdu 4 bons extraits sur 16, d'où
l'élargissement au texte entendu.

**Ce qu'on accepte** : une reformulation sans aucun mot commun ne montre plus l'extrait ; à l'inverse, un mot
courant ailleurs dans l'échange (« homme », « trouvé » / « se trouve ») peut suffire, si le sélecteur choisit
l'extrait avec assez de confiance.

## 3. Rejeu

32 appels réels (16 cas × 2, Préférence, `openai/gpt-5.6-luna`), environ 0,10 $ estimés ; facture non relue.
Latence médiane 1092 ms, p90 1376 ms, max 1457 ms.

| Contrôle du lien | Extraits attendus trouvés | Faux positifs (sur 16 réponses « aucun ») |
|---|---|---|
| Avant (lot 3, autre série d'appels) | 16/16 | 4 |
| Mot exigé dans la citation (réponses réelles) | 12/16 | 0 |
| **Version livrée** : mêmes 32 réponses rejugées par le code, sans nouvel appel | **16/16** | **0** |

Limites : corpus court, écrit par l'équipe, dont les répliques attendues partagent des mots avec les extraits ;
aucune réplique réelle de joueur extérieur.

## 4. `max:J-2.08` non retrouvé sur la question de l'hôtel

Rejeu en lecture seule de la session `3146f3d3`, tour 3 (réglages de la sandbox : reclassement `rerank-3`,
11 candidats, seuil 0,35, 6 souvenirs envoyés au plus).

- La recherche vectorielle prend la question **suivie des deux dernières répliques** (« musique », « ma famille »).
- `J-2.08` y est **25e sur 124**. Question seule : 3e.
- Il n'entre donc pas dans les 11 candidats. Quand il est reclassé, il sort **premier**.

| Candidats reclassés | `J-2.08` envoyé | Durée serveur (une mesure) |
|---|---|---|
| 11 (actuel) | non | 431 ms |
| 20 | non | 448 ms |
| 30 | oui, premier (0,79) | 810 ms |

**Proposition** : mesurer 11 contre 30 (`RAG_RETRIEVE_K`, réglage admin) sur une série de vraies questions, avec
durée et coût du reclassement ; comparer au besoin avec une recherche de la question seule ajoutée au vivier
(changement de code). Décision d'Ulrich : mesurer au lot suivant. **Aucun réglage ni recherche modifié.**

## 5. Décisions vidéo

Les vidéos écartées sont listées par titre (titre actuel du catalogue, sinon celui journalisé ; sinon
« titre introuvable (identifiant) »). Couvert par les tests ; écran non revu à l'œil.

## 6. Extrait parlé

37 extraits relus : 31 parlés, **0 transcription vérifiée**. Essai impossible (double parole, entrée du joueur
pendant l'attente : non vérifiés).

## 7. Recette humaine

Décision d'Ulrich : publier après ce lot, puis inviter des personnes n'ayant pas vu le film vers `sandbox-ulrich`
([fiche](recette_humaine_extraits_film_pas_vu.md)). La preuve de publication est au compte rendu. Testeurs et date
à choisir ; **recette non faite.**

## 8. Pas fait

- Écoute à l'oreille, recette humaine, extrait parlé.
- Mesure de la recherche (11 / 30).
- Corrections Notion de Romed (`J-2.03` / `J-2.04`, transcriptions).
- Aucune écriture Notion « Caractères » ou « Vidéos AVA », aucune migration, aucune Edge Function.

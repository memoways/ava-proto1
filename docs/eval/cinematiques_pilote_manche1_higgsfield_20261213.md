# Cinématiques, pilote C4, manche 1 : Higgsfield (13 décembre 2026)

Lot 4 de [la batterie](../plan_batterie_cinematiques.md). Six essais, deux plans, trois modèles, tous dans le même
tableau Higgsfield « AVA — Cinématiques (pilote C4) »
(`https://higgsfield.ai/canvas/cc641f1e-3511-4da4-91d3-acb6714be53e`), payés sur l'abonnement Higgsfield. Les lignes
sont dans la base Notion « Essais cinématiques », **vidéo dans le champ « Vidéo »** de chaque ligne.

## Méthode

- Images de départ : 234 (J-1.08) et 254 (J-1.10), recadrées 1920 × 1012 → 1800 × 1012 → 1920 × 1080, déposées sur le
  tableau par Ulrich (le connecteur de cette session n'expose pas l'outil de dépôt).
- Prompt validé de chaque plan, tel quel (règle du son : ambiance naturelle, ni musique ni paroles). Mode « image
  seule ». 720p, durée du plan (6 s et 7 s).
- Lecture par l'agent : trois images par vidéo (début, milieu, fin). Chaque vidéo a une piste son ; **l'absence de
  paroles et de musique n'est pas vérifiée à l'oreille** (pas d'outil d'écoute dans la session) : c'est à Ulrich.

## Résultats

| Plan | Modèle | Crédits | Ce qui tient | Ce qui casse le gabarit |
|---|---|---|---|---|
| J-1.08 | Seedance 2.0 | 27 | Les trois restent dans le cadre, poussée lente, expressions tenues | Rien de visible |
| J-1.08 | Grok | 9 | Poussée correcte, visages tenus | Emma se déplace un peu ; fumée ajoutée au fond |
| J-1.08 | Kling 3.0 | 12 | Visages de Max et Léo fidèles | Caméra trop mobile, Emma sort du cadre, fumée inventée |
| J-1.10 | Grok | 10,5 | Fumée qui dérive, Emma mains levées | Max fait un pas en avant |
| J-1.10 | Seedance 2.0 | 31,5 | Fumée qui se dissipe, les trois visibles | Max avance ; taches brunes (sang ?) sur son pull |
| J-1.10 | Kling 3.0 | 14 | Emma tenue | Max marche vers la caméra, Léo masqué : plus un instant suspendu |

Total : 104 crédits. MiniMax 2.3 non lancé : Higgsfield n'a pas su le chiffrer (erreur 422).

## Lecture

- **Meilleure fidélité** : Seedance 2.0, net sur J-1.08. Le plus cher (≈ 4,5 crédits par seconde).
- **Meilleur rapport prix / qualité** : Grok (≈ 1,5 crédit par seconde), proche de Seedance, avec de petits ajouts.
- **Kling 3.0** : bon marché mais il anime trop ; à garder seulement avec un prompt plus fermé ou le mode « image +
  extrait ».
- J-1.10 casse avec les trois modèles au même endroit : Max, fusil en main, avance. Le prompt doit le figer
  explicitement (« the man with the shotgun stays exactly in place, does not step forward ») et bannir toute tache sur
  les vêtements.

## Verdict d'Ulrich (13 décembre)

| Plan | Modèle | Note | Verdict | Remarque |
|---|---|---|---|---|
| J-1.08 | Seedance 2.0 | 4/5 | Retenu | |
| J-1.10 | Grok | 4/5 | Retenu | il manque le coup de feu |
| J-1.08 | Grok | 3/5 | À juger | |
| J-1.10 | Seedance 2.0 | 3/5 | À juger | |
| J-1.08 | Kling 3.0 | 2/5 | À juger | |
| J-1.10 | Kling 3.0 | 1/5 | Écarté | Max a l'air content d'avoir tiré |

Classement : Seedance, puis Grok, puis Kling.

Mesure du son ajoutée au lot 4 bis (`scripts/inspect_generated_video.swift`) : J-1.10 Grok reste vers -50 à
-59 dB, sans pointe (pas de coup de feu, comme entendu) ; J-1.10 Seedance monte à -16 dB en moyenne.

## Proposition pour la suite

1. Ulrich écoute les six vidéos (copies dans `~/Downloads/ava-cinematiques-pilote/`) et note dans Essais.
2. Manche 2 : Seedance 2.0 et Grok sur les quatre autres plans ; J-1.10 refait avec le prompt resserré.
3. Magnific (Space « AVA — Cinématiques ») en comparaison, une fois l'outil de dépôt disponible.

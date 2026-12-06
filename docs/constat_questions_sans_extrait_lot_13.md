# Constat — questions sans extrait et test du calage (souvenirs et extraits vidéo, lot 13)

6 décembre 2026. Aucune écriture dans Vidéos AVA, Base Caractères non touchée, aucune migration ni Edge Function.

## 1. Décisions d'Ulrich

- Allumer « À la phrase repère » et « Cinématique à la phrase repère » sur **sandbox-ulrich seul** : fait par l'admin local,
  rechargé et relu allumé (présentation des cinématiques : « Superposer à la réponse », extraits activés).
- Corriger les deux faux positifs par une **règle en code**, montrée avant d'être gardée : **les deux gardées**.

Publication : à l'ouverture du lot, le site servait déjà `2e1b2771` (lot 12), puis `74717771` (CI, lot 1) en fin de lot.

## 2. Correction d'un chiffre du lot 12

« `t9-ressenti` 1/4 » et « Peter 2/4 » comptaient les **réussites**. La vidéo était montrée à tort **3 fois sur 4** sur la question
de ressenti et 2 fois sur 4 sur Peter (5 sur 40 = 0,125).

## 3. Règle (`extractQuestionBlock`, avant tout appel au modèle)

| Question | Effet | Journal « Décisions vidéo » |
|---|---|---|
| « ça te fait… », « tu te sens… », « tu ressens… », « ton ressenti » (sauf « fait penser / dire / rire », et sauf si elle demande aussi de raconter) | aucun extrait ce tour | `extract_feeling_question` |
| **toute** la question est « C'est qui Prénom », « Qui est Prénom » ou « Prénom, c'est qui » | aucun extrait ce tour | `extract_identity_question` |

Les cinématiques gardent leurs propres règles (inchangées). Limites : liste de tournures en français (une formulation
non prévue passe) ; le prénom est reconnu à sa majuscule, telle que la transcription l'écrit ; la règle « qui est » est
étroite et taillée sur le cas observé (« Comment ça Peter est mort, c'est qui Peter » garde son extrait, attendu au corpus).

## 4. Rejeu payant

`npm run eval:extracts -- --runs 4 --pause 2500`, 27 cas × 4 (accord d'Ulrich, coût annoncé ≈ 0,17 $) ; les 8 tours écartés
par la règle n'appellent pas le modèle. Brut : `docs/eval/extraits_rejeu_lot_13_apres.json`.

| Mesure | Lot 12 | Lot 13 |
|---|---|---|
| Rappel sur les cas pertinents | 1,0 | **1,0** (68/68) |
| Faux positifs sur les cas « aucun » | 0,125 | **0,0** (0/40) |
| Latence p50 / p90 (appels au modèle) | 1,17 s / 1,40 s | 1,14 s / 1,38 s |

Le script comptait un tour écarté avant le modèle comme une erreur : corrigé, et le résumé du fichier brut recalculé sur les
mêmes réponses (pas de second rejeu). Un 0 sur ce corpus ne garantit rien sur d'autres questions.

## 5. Calage des cinématiques, testé de bout en bout

Trois cas simulés (`tests/e2e/prd4-happy-path.spec.ts`, « superposition calée ») : la vidéo attend la phrase repère puis
démarre pendant la réponse ; réplique finie avant la phrase : jamais montrée, `overlay_reply_over` avec `waitedForCueMs` ;
appel raccroché pendant l'attente : aucune vidéo ensuite. Non couverts : coupure de parole en mains libres, avatars
(Anam / Tavus / LemonSlice), ajustement de l'estimation à la vraie voix.

## 6. Non fait

Appel d'écoute, lecture du journal « Décisions vidéo » d'un appel réel, reproduction en direct de la « première vidéo non
jouée ». Les règles de ce lot ne sont **pas publiées**.

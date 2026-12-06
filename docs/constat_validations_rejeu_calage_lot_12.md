# Constat — validations d'Ulrich, rejeu du repère tardif, calage des cinématiques (souvenirs et extraits vidéo, lot 12)

6 décembre 2026. Rien publié, rien écouté, aucune écriture dans Vidéos AVA, Base Caractères non touchée.

## 1. Validations d'Ulrich (6 décembre, en ouverture de lot)

| Point | Décision |
|---|---|
| Critère « récit au passé » (`pastRecount.ts`) | **Gardé tel quel.** |
| Attente élargie de `souvenir-cauchemar` (deux extraits acceptés) | **Confirmée** : les deux extraits conviennent. |
| « Extrait après la réplique » (`PLACEMENT = "after"`) | **Laissé éteint.** |
| Règle du repère tardif (lot 11) | **Validée**, avec rejeu payant (accord d'Ulrich, coût annoncé ≈ 0,17 $). |

## 2. Rejeu payant de la règle du repère tardif

`npm run eval:extracts -- --runs 4 --pause 2500` : 27 cas × 4 passages = 108 appels au sélecteur (`openai/gpt-5.6-luna`),
catalogue de sandbox-ulrich, lien par souvenirs « préférence ». Brut : `docs/eval/extraits_rejeu_lot_12_apres.json`.
Comparaison avec le lot 10 (`extraits_rejeu_lot_10_apres.json`, même corpus, attente du cauchemar déjà élargie) :

| Mesure | Lot 10 | Lot 12 |
|---|---|---|
| Rappel sur les cas pertinents | 0,882 | **1,0** |
| Faux positifs sur les cas « aucun » | 0,05 | **0,125** |
| Choisis / `weak_link` / aucun | 66 / 21 / 21 | 73 / 13 / 21 (+1 `low_confidence`) |
| Latence p50 / p90 | 1,20 s / 1,42 s | 1,17 s / 1,40 s |

Par cas : `call2-20261206-t6-hotel-bis` 0/4 → **4/4** (l'hôtel est maintenant montré) ; `souvenir-cauchemar` 0/4 → **4/4** ;
tous les autres cas inchangés, **sauf** :

- **`call2-20261206-t9-ressenti` 4/4 → 1/4 (nouveau faux positif).** Sur « Ouais, puis qu'est-ce que ça te fait », 3 passages sur 4
  montrent « Max tue un protogyne à l'hôtel », avec un repère (« j'étais censé empêcher que ça arrive… c'est moi qui ai tiré »)
  qui est dans la 2e phrase de la réplique. La règle du repère tardif n'intervient donc pas ici (le repère est dans l'ancrage) :
  c'est le sélecteur qui répond autrement qu'au lot 10, pas la règle. **Je l'ai déduit de la position du repère, non prouvé** par un
  rejeu avec l'ancienne règle. Lien trop large entre « fusil / tiré » et une scène de tir, sur une réplique de ressenti.
- **Peter (`t4`) 2/4, inchangé** (« Max attache l'homme inconnu », lien « Peter t'a raconté »).

Lecture : le gain de rappel vient bien de la règle (hôtel) et de l'attente confirmée (cauchemar) ; le faux positif sur le ressenti
est un défaut du sélecteur à traiter. **Cas ouverts : Peter et ressenti.** Rien n'est corrigé dans ce lot (pas de règle en code
sans mesure, décision de rester sur la règle validée).

## 3. Cinématiques d'ambiance calées sur la phrase repère (livré, éteint)

Nouveau réglage `OVERLAY_CUE_ALIGNED` (Admin › Cinématiques, interrupteur « Cinématique à la phrase repère », actif seulement en
mode « Superposer à la réponse »), **éteint par défaut**. Chemin superposé (`overlayVideoSelector`, repère `replyCue`) :
après la sélection, la décision est envoyée `1,5 s` avant la phrase de la réplique qui contient le repère
(`cueAlignedStart.ts`, même estimation que pour les extraits : 15 caractères par seconde, moins le temps déjà parlé). Repère
introuvable, phrase déjà passée ou attente inférieure à 0,8 s : démarrage immédiat, comme avant. Attente plafonnée à 20 s.
À l'échéance, revérification : tour courant, réplique encore en cours avec assez de voix pour montrer la vidéo, même personnage,
rien d'autre à l'écran ; sinon la vidéo est rendue (jamais montrée, espacement rendu) et le journal écrit
`overlay_cue_wait_lost`, `overlay_reply_over` ou `overlay_reply_too_short` avec `waitedForCueMs`.

Non touchés : chemin interrupt, Game Master, Anam / Tavus / LemonSlice / TTS seul (le calage n'est lu que dans la branche
superposée, réglage éteint ⇒ code identique à avant). Limites : estimation sur le texte, pas sur le son ; **pas de test de
bout en bout du chemin superposé avec le réglage allumé** (tests unitaires du réglage et de `cueAlignedStart`) ; rien écouté.

## 4. Non fait dans ce lot

Publication (Publish dans Lovable puis `data-commit-sha`), appel d'écoute avec « À la phrase repère » allumé dans sandbox-ulrich,
lecture du journal « Décisions vidéo », reproduction en direct de la « première vidéo non jouée » : aucun n'a reçu l'accord d'Ulrich
dans ce lot (publication et opérations Lovable seulement sur accord), donc repris au lot 13.

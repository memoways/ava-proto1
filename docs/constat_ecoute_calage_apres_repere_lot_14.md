# Constat — appel d'écoute et vidéo après la phrase repère (souvenirs et extraits vidéo, lot 14)

7 décembre 2026. Aucune écriture dans Vidéos AVA, Base Caractères non touchée, aucune migration ni Edge Function, rien en
production.

## 1. Publication

À l'ouverture, `https://proto1.parle-a-ava.com` servait `data-commit-sha="13c4ac356c6842cf1b5163718c6842cc4ac2dab3"` (lot 13) :
les règles du lot 13 étaient déjà publiées, aucune publication demandée.

## 2. Appel d'écoute d'Ulrich

Session du 07.12.26 09:51, sandbox-ulrich, Max, parcours « film pas vu », 9 tours, 3 vidéos jouées, 15 écartées (journal
« Décisions vidéo », lu dans l'admin locale branchée sur le même backend).

| Tour | Question | Journal |
|---|---|---|
| 2 | hôtel | extrait « Max tue un protogyne à l'hôtel » joué ; repère « À l'hôtel, il n'y avait personne » |
| 4 | « C'est qui Peter » | aucun extrait, `extract_identity_question` |
| 6 | abri | extrait « Max découvre l'homme inconnu sous l'abri effondré » joué |
| 8, 9 | ressenti | aucun extrait, `extract_feeling_question` ; tour 9 : cinématique d'ambiance « feu de cheminée » |

Aucun `overlay_cue_wait_lost`, `overlay_reply_over` ni `overlay_reply_too_short`. Le premier extrait a bien été joué : la
« première vidéo non jouée » n'a pas été reproduite.

Ressenti d'Ulrich : « ça fonctionne mieux ». L'abri tombait bien. **L'hôtel arrivait trop tôt : la scène précédait le récit.**
Règle donnée : mieux vaut une vidéo un peu après (ou pendant) que trop tôt. Peter reste un peu confus côté réplique (la règle
vidéo, elle, a joué son rôle).

## 3. Cause

« À la phrase repère » envoyait la vidéo 1,5 s avant le **début** de la phrase repère. Pour l'hôtel, cette phrase est la
première de la réplique : aucun délai, donc démarrage immédiat, parfois avant que la voix soit audible (la décision tombe
souvent avant la première syllabe ; « pas encore audible » comptait comme « rien d'écoulé »). Pour l'abri, la phrase repère
venait plus loin : le calage semblait juste.

## 4. Correction (approuvée par Ulrich avant d'être codée)

`src/services/cueAlignedStart.ts`, pour les deux réglages de calage (extraits « À la phrase repère », cinématiques
« Cinématique à la phrase repère ») ; les deux restent allumés sur sandbox-ulrich seul.

- La vidéo vise la **fin** de la phrase repère (`cueShowOffsetMs`), envoyée 1,5 s avant pour le chargement.
- **Jamais avant la voix** : tant que la réplique n'est pas audible, on attend (vérification toutes les 200 ms, au plus 10 s),
  puis le délai se calcule depuis le vrai début de la voix (`scheduleCueStart`).
- Repère introuvable : fin de la première vraie phrase (au moins 25 caractères ; « Oui… » ne compte pas), au lieu de
  « tout de suite ».
- Avancée seulement pour laisser à la vidéo son temps d'écran minimal (2,5 s de réplique restante + apparition, marge 300 ms),
  jamais avant le début de la phrase repère.
- Seuil « attente trop courte = démarrer » (800 ms) supprimé : une petite attente est tenue plutôt que d'avancer la vidéo.
- Contrôles à l'échéance et journal inchangés (`overlay_cue_wait_lost`, `overlay_reply_over`, `overlay_reply_too_short`,
  `waitedForCueMs` = attente totale, voix comprise).

Constantes dans le code, pas dans l'admin. Limites : estimation au texte (15 caractères/s), chargement de 1,5 s jamais
mesuré ; une réplique très courte peut ne plus montrer la vidéo (`overlay_reply_too_short`), choix assumé « plutôt après ».

## 5. Validations

Tests unitaires du calcul (11), lint, typecheck, `test:regression`, `test:quality`, `test:delivery`, e2e « superposition
calée » en local ; CI `regression-gates` sur le HEAD exact de la PR. **Non écouté** après correction : à confirmer par un appel.

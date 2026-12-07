# Micro actif avant l'accueil (fiabilité de la CI, lot 3) — 7 décembre 2026

**État : correction approuvée par Ulrich le 7 décembre 2026 et réalisée. Non publiée, non essayée en usage réel.**

## Cause

Premier appel d'une session : l'écran de conversation s'affiche, et le bouton micro est actif, avant que
l'accueil du personnage soit enregistré (`handleAnswered`, `src/pages/IndexPRD4.tsx`). Un appui sur le micro
dans cet intervalle incrémente `activeTurnSequenceRef` : l'ouverture se croit périmée et s'arrête en route.
En mains libres, parler dans cet intervalle fait de même (`processTurn`, lu dans le code).
Les appels suivants (grille) n'affichent la conversation qu'après l'enregistrement (lu dans le code).

## Preuves avant correction (main `3ebb486d`, Chromium)

- `--repeat-each=10 --retries=0` sur les deux variantes : 19 verts, 1 rouge (`turn_count` 0 au lieu de 1).
- Sonde temporaire (retirée) : une requête retenue, appui sur le micro, réponse, « Terminer l'appel ».

| Requête retenue | Ce que vit le joueur |
| --- | --- |
| Fiche du personnage | Pas d'accueil, aucune réponse, « Erreur dans la conversation » ; session notée abandonnée, pas de bouton questionnaire |
| Lecture de l'état d'appel (2/2) | Le personnage est interrogé une fois, accueil absent ; « Terminer l'appel » : session notée abandonnée, conversation vide, pas de bouton questionnaire |
| Écriture de l'accueil (2/2) | « La session a changé. Recharge la page » ; accueil absent du journal enregistré |

La deuxième ligne reproduit le symptôme du lot 2. Le rouge `turn_count` 0 vient vraisemblablement du même
intervalle (déduction, non reproduit avec la sonde).

## Correction

Au premier appel, `openingPending` reste vrai de l'affichage de l'écran à l'enregistrement de l'accueil
(remis à faux aussi par le nettoyage d'appel). Pendant ce temps : bouton micro grisé avec « Un instant… »,
barre d'espace et mains libres sans effet, même garde dans `handlePTTPress` et `handleToggleHandsFree`.
« Terminer l'appel » reste utilisable.

## Vérifications

- Deux tests e2e (clic, mains libres) retiennent la lecture de l'état d'appel : rouges avant, verts après.
- Test du questionnaire inchangé : 20/20 verts (`--repeat-each=10 --retries=0`). Aucun délai allongé, aucun contrôle retiré.

## Coordination et limites

La PR brouillon #418 modifie aussi `src/pages/IndexPRD4.tsx`, à d'autres lignes (environ 2459 à 2665) ;
Ulrich a accepté le recouvrement, sa branche n'est pas touchée. La durée de l'attente en usage réel n'est pas
mesurée. La production n'a pas été consultée.

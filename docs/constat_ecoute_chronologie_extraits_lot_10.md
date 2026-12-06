# Constat — second appel d'écoute, chronologie et récit au passé (souvenirs et extraits vidéo, lot 10)

6 décembre 2026. Source : appel `6e7526f7` (sandbox-ulrich, site servi `7b77e980`), journal « Décisions vidéo » et
`experience_events` relus en lecture seule. Rien publié, aucun réglage de base changé, rien écrit dans Vidéos AVA.

## 1. Pourquoi la première vidéo ne s'est pas jouée

**Non établi.** Le journal ne contient aucun échec de lecture (`cinematic_played` sans `cinematic_completed` ni erreur).
Ce qu'il montre en revanche : au tour de l'hôtel, le chemin « extrait » a échoué (`weak_link`) alors que l'extrait
« Max tue un protogyne à l'hôtel » était relié par Timeline à un souvenir envoyé au personnage. Hypothèse la plus
probable, non prouvée : ce que l'écoute a pris pour « la première vidéo qui ne joue pas » est cet extrait refusé.
À vérifier en direct avec la console ouverte (lot 11).

## 2. Causes trouvées dans le journal

| Symptôme | Cause |
|---|---|
| Extrait de l'hôtel en retard | Le lien par mémoire ne dispensait pas du test « mot commun » : l'extrait relié à un souvenir en jeu était refusé (`no_shared_word`). |
| Chalet sur une réplique d'hôtel (tour 9) | Aucune notion de chronologie : un extrait du jour 3 pouvait illustrer un souvenir du jour 1. |
| Extrait « consommé » à tort | Un mauvais choix marquait l'extrait comme vu, il manquait ensuite au bon tour. |
| Cinématiques pendant le récit | Aucun blocage : la vidéo illustrative partait à chaque réplique, y compris quand le personnage déroulait les faits. |
| Vidéo décalée de la parole | Le démarrage de la vidéo n'est pas calé sur la phrase repère (ordre de grandeur : une à deux phrases d'écart). |

## 3. Ce qui est codé

- **Récit au passé** (`src/services/pastRecount.ts`, sans appel modèle) : une cinématique (hors extrait) attend quand
  le personnage raconte les faits (deux phrases au passé ou plus, plus que de phrases de ressenti) ou quand le joueur
  demande un récit. Elle revient quand le joueur demande le ressenti d'aujourd'hui ou que la réplique dit
  l'état présent. Appliqué aux deux voies (superposée et Game Master). Journal : `overlay_past_recount`.
  Sur l'appel : retenue aux tours 2 à 8 et 10, libérée au tour 9. Les extraits ne sont pas concernés.
- **Chronologie** (`extractSelection.ts`) : seuls les refs `J-n` datent. Un extrait d'un autre jour que les souvenirs
  en jeu est écarté, sauf si la question le nomme (mot porté par au plus trois extraits). Échec nommé :
  `extract_no_candidate_in_order`. Rien n'est écrit dans Vidéos AVA : la date vient des références déjà lues.
- **Lien par mémoire** : un extrait relié à un souvenir en jeu garde les contrôles de repère, mais n'exige plus de mot commun.
- **Moment de l'extrait silencieux** : réglage `PLACEMENT` « Pendant la parole » (défaut, comportement actuel) ou
  « Après la réplique ». **Défaut inchangé** : changer l'expérience est la décision d'Ulrich.

## 4. « Extrait après la parole du personnage » : évaluation

Pour : la parole n'est plus coupée par l'image, le lien dit/montré est plus net, le décalage disparaît.
Contre : l'extrait arrive après le moment où il aurait servi, sans mains libres le silence s'allonge, et le joueur
peut déjà avoir enchaîné. Le réglage est livré éteint ; à écouter avant de décider.

## 5. Mesure (rejeu payant, accord d'Ulrich, ≈ 0,17 $ estimé, 27 cas × 4 passages)

Rappel sur les attendus : **0,882 mesuré, 0,941 après correction d'une attente périmée** (voir plus bas), faux positifs 0,05.

- Les 16 cas du lot 4 : 15/16 à la mesure. Le seul écart, `souvenir-cauchemar`, choisit « Emma rassure Ava qui a fait un
  cauchemar » à 4/4, un extrait lui aussi relié au souvenir et juste sur le fond. L'attente du corpus
  (« cauchemar Ava » seul) était trop étroite ; elle accepte désormais les deux. Pas de nouveau rejeu : les mêmes
  réponses relues avec cette attente donnent 16/16. **C'est un jugement de ma part, à confirmer par Ulrich.**
- Huit cas de l'appel : hôtel 4/4, Peter→abri 4/4, abri 4/4, « alors » 4/4, « puis » 4/4, chalet 4/4 (au bon moment),
  ressenti 4/4 (aucun chalet, `weak_link`).
- **Reste faux** : `t6-hotel-bis` 0/4 (`cue_not_in_reply` : le repère cité n'est pas dans la question ni les deux
  premières phrases) et Peter du lot 8 (`t4`) 2/4. Attentes de l'appel : posées par moi, indicatives.

## 6. Limites

Heuristique de passé pour du français transcrit par reconnaissance vocale (un faux « retenu » ne coûte qu'une
illustration). Chronologie limitée aux souvenirs `J-n`. Rien écouté à l'oreille, parlé non vérifié, recette
« film pas vu » **non faite**. Cause de la vidéo non jouée non établie. Non publié.

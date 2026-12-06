# Constat — pourquoi la première vidéo ne s'est pas jouée, repère tardif et calage (souvenirs et extraits vidéo, lot 11)

6 décembre 2026. Source : écran admin « Décisions vidéo » (lecture seule, serveur local), session du 6 décembre 16:59 (10 tours),
que je prends pour l'appel `6e7526f7` : l'écran n'affiche pas l'identifiant, mais les tours (retenue 2 à 8, chalet au tour 9,
extrait de l'hôtel au tour 8) correspondent au constat du lot 10. Rien publié, aucun réglage de base changé, rien écrit dans
Vidéos AVA, aucun rejeu payant, aucun appel de test.

## 1. Pourquoi la première vidéo ne s'est pas jouée

**Pas un échec de lecture.** Le journal du tour 2 (le joueur demande ce qui s'est passé à l'hôtel) dit deux choses :

| Chemin | Décision | Cause |
|---|---|---|
| Extrait | écarté : `weak_link`, « citation absente de la réplique » | le sélecteur voulait « Max tue un protogyne à l'hôtel » et citait une phrase du récit au-delà des deux premières |
| Cinématique | « Max hésite avec son fusil », confiance 0,93, **jouée** pendant que le personnage parle | repère « Alors j'ai pris le fusil, et on est entrés », **4e phrase** de la réplique |

Ce que montre l'écran : aucune erreur de lecture, et l'événement « jouée » n'existe que si le média joue vraiment et que la voix
est audible (`overlay_showing`). Deux lectures restent compatibles avec « la première vidéo ne s'est pas jouée » :
l'extrait attendu de l'hôtel refusé (cause **établie**, voir 2) et la cinématique lancée dès le début de la réplique alors que
son repère vient à la 4e phrase (cause **établie**, voir 4). Laquelle Ulrich a prise pour « la première vidéo » : à lui de dire.
**Non fait** : reproduction en direct avec console et réseau (appel payant, micro simulé). Une requête directe à la base depuis la
page a été refusée par le contrôle d'autorisations ; je me suis limité à l'écran admin.

## 2. Repère tardif (`t6-hotel-bis`) : traité

Cause : le lien se prend dans la question et les deux premières phrases (lot 9). Quand le joueur demande « raconte-moi ce qui s'est
passé à l'hôtel », le récit s'étend sur plusieurs paragraphes et le moment qui montre l'extrait (« l'homme roux est apparu ») vient plus
tard. Un ancrage par souvenir n'aurait rien changé ici : aucun candidat n'est relié aux souvenirs de ce cas.

Règle ajoutée (`parseExtractSelection`) : si le repère cité manque dans l'ancrage, il peut venir de **toute la réplique**, mais
seulement si un mot **spécifique de la question** est porté par **ce que l'extrait montre** (titre, contexte, description). Pas
d'exemption par souvenir, pas de mot pris dans le dialogue de l'extrait (« je comprends » de la question liait un dialogue).
Le chalet sur une réplique d'hôtel reste refusé : la question dit « hôtel », le chalet ne le porte pas.

Mesure **gratuite** : les quatre réponses brutes enregistrées au lot 10 (`docs/eval/extraits_rejeu_lot_10_apres.json`) relues avec la
règle, sur le catalogue de sandbox-ulrich : `t6-hotel-bis` 0/4 → **3/4** ; le quatrième passage choisissait « Il faut le dire à Anne »
(lié par « comprends » dans son dialogue), il reste refusé. `t9-ressenti` reste refusé 4/4. Seules les lignes `cue_not_in_reply`
sont touchées. **Ce n'est pas un rejeu payant** : le sélecteur peut répondre autrement. Peter (`t4`, 2/4) est inchangé : la question
« C'est qui Peter » ne porte aucun mot des extraits.

## 3. Ce qui est à valider par Ulrich (non modifié)

- Le critère « récit au passé » (`pastRecount.ts`).
- L'attente élargie de `souvenir-cauchemar` (deux extraits acceptés) : mon jugement, à confirmer.
- « Extrait après la réplique » : toujours éteint.
- Nouveau : la règle du repère tardif ci-dessus (elle change quelles scènes passent, sur les extraits seulement).

## 4. Calage sur la phrase repère : livré, éteint

Réglage « Moment des extraits silencieux » : nouvelle valeur **« À la phrase repère »** (`PLACEMENT = "cue"`), défaut inchangé
(« Pendant la parole »). Avec cette valeur, un extrait silencieux n'est plus lancé dès son choix : la décision est envoyée
`1,5 s` avant la phrase de la réplique qui contient le repère (`cueAlignedStart.ts`), d'après la vitesse de voix déjà utilisée par
la superposition (15 caractères par seconde), moins le temps déjà parlé. Repère introuvable, phrase déjà passée ou attente
inférieure à 0,8 s : démarrage immédiat, comme avant. Attente plafonnée à 20 s. À l'échéance la décision est revérifiée (tour courant,
réplique en cours, même personnage, rien d'autre à l'écran, temps restant) ; sinon l'extrait est rendu (jamais montré, espacement
rendu) et le journal écrit le motif et `waitedForCueMs`.

Limites : estimation sur le texte, pas sur le son (une voix plus lente ou rapide décale) ; extraits silencieux seulement ; les
cinématiques d'ambiance (chemin superposé, `overlayVideoSelector`) ne sont **pas** calées ; rien écouté.

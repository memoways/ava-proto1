# Audit — longueur et manière de parler des personnages (3 décembre 2026)

Audit : aucun code, aucune fiche, aucun réglage modifié (exécution : section 6). Lecture seule : code sur `b00243f0`, copie des fiches
`sandbox-ulrich` (30 novembre), page Notion de Max, base Lovable, aucun appel payant d'évaluation.

## Constat de départ

Recette d'Ulrich, session `90f52567`. Au joueur qui dit « En fait, je suis Protogyne », Max répond sur Mona et son
père, puis : « j'ai encore du mal à entendre autre chose que la porte qui claque et Ava qui apprend tout hier ».
Attente : le personnage reste sur l'enjeu de la discussion, sans réciter ni composer d'images, et sans règles rigides.

**La porte vient de la fiche** (`sujets_sensibles`, Max) : « Si on te parle de Mona, tu penses d'abord à son coup de
pied dans la porte. C'est l'image qui revient. » Emma a la même phrase, et l'a redite presque telle quelle
(session `b00b6d05`, sandbox-romed : « après avoir frappé la porte d'un coup de pied… et je l'entends encore »).
La première analyse de la conversation, qui la disait inventée d'après un souvenir, était fausse.

## 1. Où la longueur est dite

| # | Source | Texte (extrait) | Modifiable |
|---|---|---|---|
| L1 | Fiche, identité (milieu d'un noyau d'environ 55 000 car.) | Max : « une à trois phrases parlées, souvent moins. […] trois mots, ou un silence suivi d'un « bon ». Un souvenir précis […] jusqu'à cinq phrases courtes. » Emma : une à trois, question quotidienne brève, souvenir jusqu'à cinq | Notion |
| L2 | Fiche, identité et interdits | Récit demandé : jusqu'à **quinze phrases**, un plafond jamais un objectif | Notion |
| L3 | Contrat de conversation, `src/agents/responseHook.ts` | « **deux à trois** phrases, autour de 60 mots ; plus bref seulement si la relation l'exige. Un souvenir précis […] jusqu'à **quatre** » | Code |
| L4 | Format de sortie, ajouté **à la fin** du prompt, titré « IMPÉRATIF » (`responseIntentStream.ts`) | « **70 mots maximum** […] Vise deux à trois phrases, autour de 60 mots : une réplique d'une seule phrase courte laisse l'interlocuteur sans prise. » | Code |
| L5 | Réglage `LLM_MAX_TOKENS` = 360 (tous environnements) | Le plafond de mots en dérive (borné à 70) | Admin LLM |
| L6 | Admin « Style de réponse » (`responseStyle`) | « 2 à 3 phrases (60 à 70 mots) […] accroche » | Admin, **aucun lecteur trouvé dans le prompt du jeu** |

Contradictions :

- L1 autorise trois mots ; L4 dit de ne pas faire une seule phrase courte.
- L2 permet quinze phrases ; L4 limite à 70 mots. Le récit développé voulu par la fiche est impossible.
- L1 (cinq phrases pour un souvenir) contre L3 (quatre).
- La hiérarchie écrite dans le prompt ne parle pas de longueur : rien ne dit au modèle qui l'emporte.

Mesure (sessions sandbox depuis le 30 novembre, ouvertures exclues) : Max, 101 répliques, médiane **52 mots** ;
**48** quand le joueur a dit six mots ou moins (23 cas) ; **4** répliques de quinze mots ou moins. Emma, 13 répliques,
médiane 57, aucune courte. **C'est le code qui gagne, pas la fiche.**

## 2. Où la manière de dire est dite

### Fin de réplique

| Source | Consigne |
|---|---|
| Contrat (`responseHook.ts`) | « livre d'abord ton contenu, puis laisse une prise : un fil de ton drame » ; « Varie l'accroche : ne reprends pas un fil ou une image déjà donnés » |
| Invariant de gravité (`gravity.ts`) | « Ce qui reste ouvert en fin de réplique est un fil de ton drame » ; « ta situation prend toute la place » |
| Format de sortie | « Termine sur une accroche (un fil de ton drame laissé ouvert, une réaction) » |
| Fiche, interdits | « Tu n'ajoutes pas systématiquement une relance à la fin » |
| Fiche, dynamique et voix | « tu peux t'arrêter sans conclusion, sans résumé de remplacement » ; « Tu n'as pas à terminer une pensée » |

Le code dit trois fois d'ajouter un fil ; la fiche dit de ne pas le faire. « Ne reprends pas une image déjà donnée »
pousse en plus à en trouver une nouvelle à chaque réplique.

### Ce qui fait réciter ou dériver

| Source | Consigne | Effet probable |
|---|---|---|
| Fiche, sujet Mona (Max et Emma) | « tu penses d'abord à son coup de pied dans la porte. C'est l'image qui revient. » | Image imposée dès que Mona ou « protogyne » apparaît ; observée chez les deux |
| Fiche, dynamique | « Ce moteur […] te permet de relancer, de dévier, de revenir à ce qui te travaille, sans attendre » | Permission de changer de sujet à tout moment |
| Fiche, dynamique | En racontant : « en fragments : une image, un geste » | Prévu pour un récit, probablement appliqué ailleurs |
| Fiche, dynamique | « Quand tu ne sais plus quoi dire, c'est vers ces choses concrètes que tu reviens » | Retour à « Emma dans la cuisine, Ava dans sa chambre » |
| Code, souvenirs (`RAG_USAGE_LINE`) | « ce qui en remonte, c'est ce que ça te fait maintenant » | Invite à faire remonter les trois souvenirs joints à chaque tour |
| Code, « déjà dit » | « dis ce qui a bougé depuis ou passe à autre chose » | Pousse vers du nouveau |
| Code, ouverture avec le bénévole | « ne déballe pas toute ta situation » | Retient, mais cesse après quatre échanges |

### Ce qui retient déjà

Contrat : « Réagis à la demande présente […] Aucun monologue. » Format de sortie et code : une question clôt la
réplique. Fiche : question en retour seulement si utile, aucun événement ou lieu ajouté. Aucune consigne ne dit
simplement : quand la personne parle d'elle, réponds-lui d'abord.

### Autres réglages examinés

État du personnage (radar), parole du tour, directive relationnelle et orientation du Game Master règlent
l'attitude ; aucune ligne de longueur n'y a été trouvée par recherche dans le code (leurs textes éditoriaux n'ont pas
tous été relus). La température 1,4 des réglages **n'est pas envoyée** au modèle `gpt-5.6-luna`
(`llmModelCapabilities.ts`) : elle n'explique rien.

## 3. Principe proposé : un propriétaire par sujet

| Sujet | Propriétaire proposé | L'autre se tait |
|---|---|---|
| Longueur, fin de réplique, images, façon de raconter | **Fiche Notion** (propre à chaque personnage) | Le code ne vise plus de longueur et n'impose plus de fin |
| Format technique, plafond de sécurité, question qui rend la parole, gravité (ni humour ni détail domestique) | **Code** | La fiche n'a rien à répéter |
| Rester sur l'enjeu de la discussion | **Code**, une seule phrase, commune à tous | — |

## 4. Solutions

### S1 — La fiche décide, le code se tait (recommandée)

**Code** (textes proposés, à valider) :

1. `responseHook.ts` : supprimer les lignes « Longueur » et « Accroche ». Les remplacer par : « Longueur et façon de
   finir : celles de ta fiche. Pars de ce que la personne vient de dire, surtout quand elle parle d'elle ; ce qui te
   travaille peut remonter, sans avoir à le faire à chaque réplique. »
2. Format de sortie : retirer « Vise deux à trois phrases… » et « Termine sur une accroche… ». Garder un plafond
   présenté comme une sécurité, pas une cible.
3. Gravité : retirer « Ce qui reste ouvert en fin de réplique est un fil de ton drame » en gardant « jamais un détail
   du décor ». Remplacer « ta situation prend toute la place » par « ta situation pèse sur tout ce que tu dis ».
4. Souvenirs : « Ce sont tes souvenirs, pas un dossier : ils t'aident à répondre juste à ce qu'on te dit ; ne les
   récite pas. » (point 1 resté en attente du retour de Romed).
5. Plafond : aujourd'hui 70 mots. Pour honorer le récit développé (L2), environ 180 mots et `LLM_MAX_TOKENS` ≈ 700,
   soit des réponses développées plus longues à écouter et à synthétiser (coût et délai). Alternative : garder 70 et
   ramener la fiche à ce que 70 mots permettent. **Décision à prendre.**

**Fiches** (à faire par Ulrich ou Romed dans Notion, puis synchroniser) :

- Max et Emma, sujet Mona : « Son coup de pied dans la porte fait partie de ce qui te pèse. Il ne vient que si
  l'échange s'attarde sur ce moment, avec tes mots d'alors, pas comme une formule. »
- Moteur : remplacer « sans attendre que l'interlocuteur le fasse pour toi » par « quand l'échange t'y a mené ».

**Pour** : une seule voix par sujet, souplesse, réglable sans code. **Contre** : les règles retirées avaient été
ajoutées contre des réponses trop courtes et sans prise (lot R1) et une dérive vers le café (G1) ; le premier défaut
peut revenir. Le garde-fou de gravité reste.

### S2 — Code seul

Points 1 à 5 sans toucher aux fiches. Plus rapide, mais l'image de la porte reste écrite pour les deux personnages.

### S3 — Fiches seules

Retouches Notion sans code. Sans effet attendu sur la longueur ni sur l'accroche : le code les contredit et gagne.

### Écartée : seuil de dérive tenu par le code

Interdire de dériver pendant N échanges ferme trop et ignore ce que la personne demande.

## 5. Ordre conseillé et vérification

Tests utilisateurs de Benoît les 4 et 6 décembre, présentation le 5 : changer la longueur la veille expose à des
comportements non écoutés. La fusion sur main ne touche pas la production ; elle atteint un environnement à sa
publication.

1. Valider les textes S1 et le plafond.
2. Lot code, puis retouches Notion et synchronisation de la sandbox.
3. Mesurer avant/après sur les mêmes tours : médiane de mots, part des répliques courtes, images de fiche répétées,
   réponses au propos de la personne. Rejeu payant : annoncer le coût avant.
4. Écoute d'Ulrich et de Romed.

## Limites de cet audit

- Les effets des consignes sont déduits des textes et de quelques sessions ; aucun avant/après n'a été joué.
- Le prompt complet du tour fautif n'a pas été enregistré (pas de trace diagnostique) : sections et tailles connues,
  texte reconstitué depuis le code et la copie des fiches.
- Notion comparé sur Max seulement, par présence des phrases citées ; Emma lue dans la copie sandbox. Les fiches
  des autres environnements ont des empreintes identiques sur la voix et la dynamique.
- Coupure après une question : le texte coupé n'est pas conservé, son effet sur des questions rhétoriques reste
  inconnu.

## 6. Décisions d'Ulrich et exécution (3 décembre 2026, lot 5)

Décisions : solution **S1** ; plafond **180 mots et `LLM_MAX_TOKENS` 700** ; les **quatre textes** ci-dessous,
ligne des souvenirs comprise (retour de Romed non reçu) ; publication **avant les tests** des 4 et 6 décembre
(contre la recommandation « après » ; la publication reste à autoriser et une écoute rapide la précède).

### Code livré

| Endroit | Texte joué |
|---|---|
| Contrat (`responseHook.ts`) | « Longueur et façon de finir : celles de ta fiche. Pars de ce que la personne vient de dire, surtout quand elle parle d'elle ; ce qui te travaille peut remonter, sans avoir à le faire à chaque réplique. » |
| Format de sortie (`responseIntentStream.ts`) | « Limite du discours : N mots maximum, y compris citations et questions : c'est une sécurité technique, pas une longueur à atteindre. » Les phrases « Vise deux à trois phrases… » et « Termine sur une accroche… » sont retirées. |
| Gravité (`gravity.ts`) | « ta situation pèse sur tout ce que tu dis » ; « Si quelque chose reste ouvert en fin de réplique, ce n'est jamais un détail du décor. » |
| Souvenirs (`RAG_USAGE_LINE`) | « Ce sont tes souvenirs, pas un dossier : ils t'aident à répondre juste à ce qu'on te dit ; ne les récite pas. » |

N = `min(180, (budget − 70) / 3)` : 96 mots à 360 tokens, 136 à 480, 180 à 700. Borne Admin relevée de 480 à 700 ;
défaut du dépôt inchangé (360). Réglage **sandbox-ulrich passé à 700** (relu en base) ; `prod`, sandbox-romed,
sandbox-benoit et sandbox-julien restent à 360. Tant que ce code n'est pas publié, la version en ligne ramène 700 à 480.

L'aperçu « Ce que reçoit le personnage » et le juge rejoué passent par les compilateurs du jeu : ils reprennent ces
textes sans changement propre. Non modifiés, à signaler : le juge note la longueur sur « Longueur max » de chaque
question (repli « 1-2 phrases orales »), et le réglage Admin « Style de réponse », sans lecteur dans le jeu, garde
l'ancien texte.

### Retouches Notion (Ulrich ou Romed, une à la fois ; rien n'a été écrit dans les fiches)

Texte relu dans les pages Max et Emma le 3 décembre.

| # | Fiche, champ | Remplacer | Par |
|---|---|---|---|
| 1 | Max, « Sujets sensibles », puce Mona | « Si on te parle de Mona, tu penses d'abord à son coup de pied dans la porte. C'est l'image qui revient. » | « Son coup de pied dans la porte fait partie de ce qui te pèse. Il ne vient que si l'échange s'attarde sur ce moment, avec tes mots d'alors, pas comme une formule. » |
| 2 | Emma, « Sujets sensibles », puce Mona | « Tu penses d'abord à son coup de pied dans la porte, c'est l'image qui revient. » | même texte qu'en 1 |
| 3 | Max, « Dynamique de la conversation » | « sans attendre que l'interlocuteur le fasse pour toi » | « quand l'échange t'y a mené » |
| 4 | Emma, « Dynamique de la conversation » | « sans attendre que l’interlocuteur le fasse pour toi » | « quand l’échange t’y a mené » |

Ensuite : synchroniser sandbox-ulrich.

## 7. Mesure avant/après (3 décembre 2026, lot 6)

### Vérifié le même jour (lecture seule)

- Site publié : `155406552f9313a88f5ad8326197ae67efaf9102` (`data-commit-sha` de `proto1.parle-a-ava.com`), tête de main
  d'alors ; le lot 5 et le crescendo sont en ligne.
- Fiches Max et Emma : les quatre retouches de la section 6 sont faites. La retouche du crescendo (« Une fois la
  confiance installée, et seulement alors… », [texte](plan_crescendo_parole.md#retouche-notion-proposée-ulrich-lapplique--lecture-seule-faite-le-3-décembre))
  ne l'est pas. Fautes toujours là : « contaminé toi aussi » (Emma), « lors du contact un homme » (les deux).
- `LLM_MAX_TOKENS` : 700 sur sandbox-ulrich ; 360 sur prod, sandbox-romed, sandbox-benoit, sandbox-julien.

### Méthode

- Avant : répliques entendues sur sandbox-ulrich, sandbox-romed et sandbox-benoit du 30 novembre au 3 décembre,
  09 h 50 UTC (avant le lot 5) : Max 97, Emma 12.
- Après : les mêmes 109 tours rejoués ([liste](../scripts/eval-judge/speechLengthTurns.json)) avec le code du jour,
  la fiche et les réglages de sandbox-ulrich, historique réel entendu, RAG réel, **Game Master coupé** : le palier
  « confiance » n'est pas testé. Un seul passage. Coût 0,488 $ (accord d'Ulrich, plafond 0,80 $), 0 erreur.
- Détail et répliques : [rapport du rejeu](eval/parole_longueur_20261203_rejeu.md).

### Chiffres

| Mesure | Max avant → après | Emma avant → après |
|---|---|---|
| Répliques | 97 → 97 | 12 → 12 |
| Médiane (mots) | 52 (≈ 21 s) → 37 (≈ 15 s) | 54 → 40 (≈ 16 s) |
| La plus longue (mots) | 72 → 73 | 65 → 55 |
| 15 mots ou moins | 4 (4 %) → 10 (10 %) | 0 → 1 |
| 71 mots ou plus | 1 → 1 | 0 → 0 |
| Médiane quand le joueur dit 6 mots ou moins | 47 (20 cas) → 23 (21 cas) | 44 → 9 (2 cas) |
| Finit par une question | 3 (3 %) → 11 (11 %) | 0 → 4 |
| Image du coup de pied dans la porte | 1 → 0 | 0 → 0 |
| Aveu d'impuissance en fin | 34 % → 20 % | 8 → 4 répliques |
| « Et… je ne sais pas » | 13 → 8 répliques | |
| Récitation du canon | 27 % → 11 % | |
| Approbation en tête | 17 → 22 répliques | |
| Relance réflexe | 2 → 8 répliques | 0 → 3 |
| Répétition dans l'appel (Max et Emma) | 8 (7 %) → 11 (10 %) | |

Max par moment de l'appel : tours 1 à 4 (33), médiane 47 → 24 ; tours 5 à 8 (24), 53 → 40 ; tours 9 et après (40),
55 → 43. La voix est estimée à 2,5 mots par seconde, non mesurée. La comptabilité des tics repère des formules, pas un
ton. La médiane de référence du prompt du lot (Max 101 répliques, 52 mots) porte sur un relevé un peu plus large ;
le tableau compare les mêmes 109 tours.

### Lecture

- Les répliques répondent au propos de la personne ; aucun monologue.
- Réponses sèches (risque du lot R1) : limité. Une réplique d'un mot dans une session en allemand.
- Dérive vers le décor (G1) : à surveiller. « Emma est dans la cuisine » revient dans 12 répliques sur 109, dont
  quatre de suite (session `f84f`, tours 2 à 5) alors que le joueur parle de problèmes techniques.
- La hausse des relances vient surtout de la vérification du bénévole aux premiers tours (« la cellule de soutien ? »).
- Des joueurs germanophones reçoivent de Max des réponses en partie en allemand ; Emma demande le français.
- Récit développé au palier « confiance » : non mesuré.

### Défaut trouvé : caractères d'autres alphabets en fin de réplique

4 répliques rejouées sur 109 finissent par un fragment que la voix lirait : `e019831f` tours 14 et 25, `57809577`
tours 6 et 10. Rejeu : `openai/gpt-5.6-luna`, fournisseur OpenAI, tri par latence, température 1,4. Aucune des
répliques réelles mesurées ici n'en contient ; en base depuis le 1er novembre, une seule (2 novembre). Aucun filtre
dans le code. Cause non établie, trajet en direct non vérifié. Non corrigé dans ce lot.

### Reste

Écoute d'Ulrich et de Romed sur le site publié (rien écouté) ; ligne des souvenirs à revoir avec le retour de Romed
(non reçu). [Prompt du lot 7](prompt_reprise_parole_coherente_lot_7.md).

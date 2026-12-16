# Constat — fins de phrases du joueur coupées, perdues ou reportées (16 décembre 2026)

Signalé par Ulrich après un long appel (`1386d7bb`, sandbox-ulrich, 16 décembre, fr, 20 répliques) : souvent, les deux ou
trois derniers mots du joueur manquent, ou arrivent avec la phrase suivante, et la réponse du personnage est faussée.
Diagnostic du matin ; **la langue devinée a été traitée le jour même** (voir « Suite »), les mots perdus et les fins
reportées au lot 2 (fin du document).

## En bref

1. **Le défaut est réel et plus ancien que les réglages récents.** On le retrouve dans les trois appels relus (`1386d7bb`,
   `94ba33ff` en français, `86bdaa75` en anglais) et dans des appels du 30 novembre et du 8 décembre.
2. **Cause la mieux établie : en français, la reconnaissance vocale n'était pas réglée sur le français.** L'app demandait à
   Deepgram de deviner la langue (`multi`), même quand le réglage dit « fr ». Des mots courts sont pris pour de l'anglais,
   de l'arabe ou de l'hébreu, et des fins de phrase glissent au tour suivant.
3. **Seconde cause : le tour est parfois clos pendant une pause du joueur.** La suite de la phrase devient le tour d'après.
   Cela arrive aussi en anglais, où la langue est fixée : régler le français ne suffira donc pas à tout supprimer.

## Ce que montrent les appels

| Appel | Langue demandée à Deepgram | Constat |
|---|---|---|
| `1386d7bb` (Ulrich, 16/12) | `multi` | 5 tours sur 25 interrompus ; phrases sans leur fin, fins reportées, mots anglais au milieu du français |
| `94ba33ff` (campagne, 14/12) | `multi` | 39 tours sur 68 interrompus ; phrases coupées en deux tours, mots en arabe |
| `86bdaa75` (campagne, 15/12) | `en` | phrases coupées en deux tours, sans mots étrangers |

Dans `1386d7bb`, Deepgram a confirmé la fin de chaque tour en 113 à 177 ms : les mots ne se perdent pas faute de réponse
de sa part. La coupure d'Ulrich par Max (une fois) est compatible avec la seconde cause ; elle n'a pas été isolée.

## Essai contrôlé

Huit phrases de test écrites pour l'essai, trois voix de synthèse, avec des pauses, envoyées au vrai service Deepgram avec
le code réel de l'app (`DeepgramSTT`, détecteur de voix, règle de fin de tour). 264 passages valides, dans deux ordres.

| Langue demandée | Règle du silence | Passages | Mots retrouvés | Fin reportée au tour suivant |
|---|---|---|---|---|
| `multi` (avant) | voix (sandbox-ulrich) | 120 | 86 % | 20 (17 %) |
| **`fr`** | voix (sandbox-ulrich) | 120 | **94 %** | **7 (6 %)** |
| `multi` (avant) | mots (autres sandbox, campagne) | 24 | 85 % | 10 (42 %) |

- Mots pris pour une autre langue : 19 passages sur 144 en `multi`, **aucun** en `fr`.
- **Ce que `fr` n'améliore pas** : les deux derniers mots attendus manquent ou sont mal compris aussi souvent (21 passages
  sur 120 en `fr`, 23 sur 144 en `multi`). Ce sont surtout des prénoms (Louise, Ava, Anne) mal reconnus.
- La recherche anticipée des souvenirs (envoi `Finalize` à 200 ms, lot 1d) n'a pas d'effet constant : écartée comme cause
  principale. **Corrigé au lot 2 : c'est bien elle qui perd les derniers mots courts.**
- `fr` avec la règle « mots » n'a pas été essayé. La règle « voix » coupe moins en `multi`, sur peu de passages.

Limites : voix de synthèse et pauses ajoutées à la main. L'essai compare des réglages ; il ne dit pas à quelle fréquence le
défaut touche un vrai joueur. Seul un appel réel le dira. Coût Deepgram non mesuré (faible, estimé à moins de 0,30 $).

## Où cela se passe dans le code

- `supabase/functions/_shared/deepgramDefaults.ts`, `resolveDeepgramLanguage` : `fr` et `fr-fr` deviennent `multi` (depuis
  le 25 novembre, #276 ; repris par la [décision multilingue](plan_multilingue_ava.md)). L'écran ne peut donc pas imposer
  le français.
- `src/services/handsFreeVoice.ts`, `endOfTurnStep` : décide la fin du tour.
- `src/services/deepgramSTT.ts` : après la fin du tour, l'audio retenu est rejoué dans le tour suivant. À la lecture, un mot
  entendu pendant que le personnage réfléchit ou parle, et non accepté comme interruption, reste aussi en mémoire et
  précède la phrase suivante (non isolé par un essai).

## Suite : comprendre toutes les langues, répondre dans celle du départ (16 décembre)

Le matin, la reconnaissance a été verrouillée sur la langue choisie (PR 546). Après un appel réel, Ulrich a décidé le
contraire pour l'écoute : le joueur parle la langue qu'il veut, dans toutes les parties ; le personnage répond toujours, texte
et voix, dans la langue choisie au départ. Le message de refus est retiré. Deepgram reçoit `multi` avec les indices
`fr, en, de` dans toutes les parties ; la consigne de langue de réponse vaut maintenant aussi en français.

### Ce que cela coûte, mesuré sur le vrai Deepgram

Huit phrases de test par langue, trois voix de synthèse, mêmes pauses, code réel de l'app, règle « voix », 360 passages sans
erreur. La demande étant la même dans les trois parties, la ligne « anglais » vaut aussi pour de l'anglais en partie française.

| Le joueur parle | Écoute | Passages | Mots retrouvés | Fin reportée au tour suivant | Phrase très abîmée (moins de 80 % des mots) |
|---|---|---|---|---|---|
| français | `fr` seul | 48 | 94 % | 2 (4 %) | 5 |
| **français** | **toutes les langues** | 48 | **87 %** | **8 (17 %)** | **9** |
| anglais | `en` seul | 48 | 99 % | 6 (13 %) | 0 |
| **anglais** | **toutes les langues** | 48 | **97 %** | **6 (13 %)** | **3** |
| allemand | `de` seul | 48 | 96 % | 6 (13 %) | 2 |
| **allemand** | **toutes les langues** | 48 | **90 %** | **8 (17 %)** | **5** |

- **Anglais** : presque aucune perte. **Allemand** : perte modérée, surtout avec une des trois voix.
- **Français : c'est la langue la plus abîmée**, et presque toujours au même endroit, les petits mots du début : « Ouais »
  devient « Where » ou « We're », « D'accord » un mot en arabe, en hébreu ou en russe (6 passages sur 48, aucun avec `fr`
  seul). Les 8 fins reportées sont toutes sur ces deux phrases. Les phrases qui commencent autrement sont bien comprises.
- Ne donner qu'un seul indice (la langue de la partie) ne corrige rien en français (24 passages : 86 %, 4 fins reportées).
- Une fin reportée arrive aussi avec une seule langue : c'est la seconde cause (tour clos pendant une pause), inchangée.

### La réponse reste-t-elle dans la langue du départ ?

32 questions posées à Max et Emma par la vraie chaîne (parties `fr`, `en`, `de` ; questions en français, anglais, allemand,
espagnol, dont « réponds-moi en anglais »). 29 réponses du modèle, **29 dans la langue de la partie**, dès le premier mot ;
3 délais dépassés (phrase de secours du code, non comptée). Défaut vu : quand on lui demande de changer de langue, le
personnage explique souvent qu'il répond en français, ce qui sort un peu du récit. Coût : 0,093 $ au moins (7 appels sans prix
encore lu).

Limites : voix de synthèse, pauses ajoutées à la main, un seul modèle (`nova-3`). Coût Deepgram non mesuré, estimé à environ
0,50 $.

## Lot 2 : les derniers mots perdus, cause isolée et corrigée (16 décembre)

Appel réel d'Ulrich sur la version publiée `8f427689` (`d92ee9bd`, 13:22 UTC, 17 répliques). Un nom final n'est arrivé
nulle part, ni dans sa phrase ni dans la suivante. Même perte deux fois le matin (`251eb583`). Ce n'est pas une fin
reportée : le mot est **perdu**.

### Trois mécanismes distincts, reproduits sur le banc

1. **Mot perdu : l'app coupait la phrase elle-même.** Depuis le 11 décembre (#490), elle demandait à Deepgram de figer la
   phrase 200 ms après chaque arrêt de la voix, pour chercher les souvenirs en avance. La petite pause avant un dernier mot
   court suffisait : ce mot, seul et sans contexte, revenait vide. L'essai du matin avait écarté cette piste parce
   qu'aucune de ses phrases ne finissait par un mot isolé.
2. **Mot affiché puis effacé** : la réponse finale de Deepgram est parfois plus courte que le texte déjà montré au joueur.
3. **Fin reportée** : la pause dépasse le silence réglé, le tour se ferme. La suite n'était recollée que si elle comptait
   assez de mots pour une interruption (3) ; un ou deux mots restaient en attente et précédaient la phrase suivante.

### Corrections

1. La demande part après 480 ms au lieu de 200 (`PHRASE_ASK_SILENCE_MS`).
2. Si la réponse finale ne fait que raccourcir le texte montré, le texte montré est gardé (`keepShownEnding`) ; une vraie
   correction de Deepgram l'emporte.
3. Tant que rien de la réponse n'a été entendu, un seul vrai mot, avec une voix confirmée par le détecteur, revient à sa
   phrase (`continuesUnheardTurn`) et la réponse repart sur la phrase entière. Si la réponse a commencé, un mot refusé
   depuis plus de 2,5 s n'est plus collé devant la phrase suivante (`staleRejectedWords`).

La durée du silence et le nombre de mots pour interrompre Max n'ont pas changé.

### Mesure

Huit phrases par langue finissant par un mot court après une pause de 260 à 450 ms, trois voix de synthèse, vrai Deepgram.
Essai croisé, ancien et nouveau délai mélangés dans la même série, 144 passages :

| Dernier mot correct | 200 ms | 480 ms |
|---|---|---|
| français | 15 sur 24 | 18 sur 24 |
| anglais | 21 sur 24 | 24 sur 24 |
| allemand | 19 sur 24 | 21 sur 24 |
| **total** | **55 sur 72** | **63 sur 72** |

- Code final, 144 autres passages : 121 corrects (84 %), contre 56 sur 72 (78 %) avant. Sans aucune demande anticipée :
  64 sur 72. Il reste surtout des mots **mal compris** (« armes » / « arbres »), et quelques mots encore absents.
- Fins reportées sur le banc : inchangées (3 contre 4 sur 18), ce qui est attendu : le recollage vit dans la page. La suite
  arrive environ 1,15 s après la décision ; dans l'appel d'Ulrich, Max commence à parler après 1,4 à 3 s.
- Appel local avec Max (`568c3b6e`, voix seule, micro simulé, **à écarter des mesures**) : phrase coupée par 1 s de pause
  redevenue une seule réplique ; un « D'accord » dit pendant la réponse n'est plus collé à la question suivante.
- **Prix** : l'avance de la recherche de souvenirs passe d'environ 0,55 à 0,3 s ; la réponse peut donc commencer environ
  0,25 s plus tard. Deux recherches anticipées sur trois ont servi dans l'appel local.

Limites : voix de synthèse ; seul un appel réel dira ce qu'un joueur ressent. Une pause de plus de 600 ms environ avant le
dernier mot peut encore le faire perdre. Une fin dite quand Max parle déjà devient une nouvelle phrase ou reste sans
réponse si elle est trop courte pour l'interrompre. Deepgram : environ 1 $, estimé, non mesuré.

## Reste à corriger

1. Prénoms et mots mal compris en fin de phrase.
2. « Ouais » et « D'accord » mal compris en début de phrase quand toutes les langues sont écoutées.

[Reprise lot 3, après publication et un appel réel](prompt_reprise_fins_de_phrases_lot_3.md).

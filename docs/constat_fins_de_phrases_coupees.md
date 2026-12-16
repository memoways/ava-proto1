# Constat — fins de phrases du joueur coupées, perdues ou reportées (16 décembre 2026)

Signalé par Ulrich après un long appel (`1386d7bb`, sandbox-ulrich, 16 décembre, fr, 20 répliques) : souvent, les deux ou
trois derniers mots du joueur manquent, ou arrivent avec la phrase suivante, et la réponse du personnage est faussée.
Diagnostic seul : **rien n'est corrigé ici**, aucun réglage changé.

## En bref

1. **Le défaut est réel et plus ancien que les réglages récents.** On le retrouve dans les trois appels relus (`1386d7bb`,
   `94ba33ff` en français, `86bdaa75` en anglais) et dans des appels du 30 novembre et du 8 décembre.
2. **Cause la mieux établie : en français, la reconnaissance vocale n'est pas réglée sur le français.** L'app demande à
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
| `multi` (aujourd'hui) | voix (sandbox-ulrich) | 120 | 86 % | 20 (17 %) |
| **`fr`** | voix (sandbox-ulrich) | 120 | **94 %** | **7 (6 %)** |
| `multi` (aujourd'hui) | mots (autres sandbox, campagne) | 24 | 85 % | 10 (42 %) |

- Mots pris pour une autre langue : 19 passages sur 144 en `multi`, **aucun** en `fr`.
- **Ce que `fr` n'améliore pas** : les deux derniers mots attendus manquent ou sont mal compris aussi souvent (21 passages
  sur 120 en `fr`, 23 sur 144 en `multi`). Ce sont surtout des prénoms (Louise, Ava, Anne) mal reconnus.
- La recherche anticipée des souvenirs (envoi `Finalize` à 200 ms, lot 1d) n'a pas d'effet constant : écartée comme cause
  principale.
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

## Correction proposée (à décider par Ulrich)

1. Session française : demander vraiment `fr` ; garder `multi` comme choix explicite. D'abord sur `sandbox-ulrich`.
   Contrepartie : un joueur qui passe à l'anglais ou à l'allemand en pleine partie française sera moins bien compris.
2. Reste d'une phrase : la recoller à son tour si la réponse n'a pas commencé, sinon ne pas la coller devant la suivante.
3. Un appel réel d'Ulrich avant et après, puis décider pour les autres environnements.

Cela change le jeu : pendant la campagne (jusqu'au 26 décembre), sandbox-benoit ne doit changer que sur décision d'Ulrich,
sinon les appels ne sont plus comparables. [Reprise](prompt_reprise_fins_de_phrases_lot_1.md).

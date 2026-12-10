# Une réplique coupée sans être entendue n'est plus recopiée (lot 19)

Approuvé par Ulrich le 10 décembre 2026.

## Constat (lecture seule)

Appel `f014f1db` : les messages 25 et 31 reprennent mot pour mot les messages 23 et 29, coupés par le joueur après
0,9 s et 0,2 s de voix. La note « CONTINUITÉ PRIVÉE » (`formatPrivateDeliveryContext`) redonnait au tour suivant le
texte entier, avec « Intention privée à reprendre si pertinente ». Sur les 80 dernières sessions : 36 répliques
suivaient une coupure sans rien d'entendu, 7 la recopiaient, toutes sous 2 s de voix. La consigne envoyée n'est pas
conservée en base : la cause vient du code et de ces cas.

## Correction

`cutUnheard` (`responseDelivery.ts`) : coupée par le joueur, rien de confirmé entendu, voix de moins de 2 s. Dans ce
cas, aucune note. La même règle réunissait déjà les phrases du joueur (`cutBeforeHeard`). Aucun appel ni délai de plus,
aucun réglage ; le seuil reste figé dans le code.

Exemple : « comment tu te sens ? », coupure, « que s'est-il passé à l'hôtel ? » : le personnage reçoit les deux phrases
réunies et rédige une réponse neuve.

## Hors périmètre

Au-delà de 2 s, la note reste (reprise presque identique vue à 2,1 s). Les quatre doublons d'autre origine (accueil,
tours échoués ou annulés) ne sont pas analysés.

## Recette

Appel réel : couper le personnage dès les premiers mots, puis poser une autre question. La réponse doit porter sur la
nouvelle phrase et ne pas être la copie de la réplique coupée (`sessions.conversation_log`).

## Appel réel du 10 décembre (`01214128`, `2067a61f`)

- Coupures à 39 ms (message 13) et 0 ms (message 15) : la réplique suivante est neuve.
- Coupure à 4,7 s (message 7) : le message 9 la reprend mot pour mot. La note reste au-delà de 2 s, avec « Ne redis pas
  ce début à l'identique » et « Intention privée à reprendre si pertinente » ; la consigne n'a pas été suivie. Le but du
  lot n'est donc atteint que sous 2 s. Suite proposée, non approuvée : pour une réplique coupée, retirer « à reprendre »
  et la continuation, et demander de répondre à la nouvelle phrase sans recommencer la réplique.

## Lot 19b, approuvé par Ulrich le 10 décembre 2026

`describePlayerCut` : coupure par le joueur, rien de confirmé entendu, 2 s ou plus (ou durée inconnue). La note cite la
réplique et la durée connue, sans intention ni continuation, et demande de répondre à la nouvelle phrase sans la
recommencer. Un début confirmé entendu et les autres interruptions sont inchangés. Aucun appel ni délai de plus. C'est
une consigne au modèle : seul un appel réel la confirme. Recette : couper après 3 à 5 s, poser une autre question,
comparer les deux répliques dans `sessions.conversation_log`.

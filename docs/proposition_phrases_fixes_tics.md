# Proposition — phrases fixes du code (correctifs structurels des tics, lot 1, correctif 3)

29 novembre 2026. **Validé par Ulrich le 29 novembre et appliqué dans le code.** Les phrases viennent de
[`characterConversationContinuity.ts`](../src/services/characterConversationContinuity.ts) : écrites en
dur, ni Notion ni réglage. Le modèle ne les touche pas : leur effet se compte sans appel au modèle.

## D'où viennent les tics des ouvertures (appels réels, 19-28 novembre)

Relevé des [62 ouvertures](eval/tics_20261128_appels.md) (50 Max, 12 Emma), texte entendu :

| Fois | Qui | Phrase | Source |
|---|---|---|---|
| 20 | Max | Allô. Max à l'appareil. Je vous écoute. | code (`sandbox-ulrich`, approuvée le 26 octobre) |
| 18 | Max | Oui, c'est Max. Qu'est-ce qui vous amène ? | code (`sandbox-ulrich`, approuvée le 26 octobre) |
| 10 | Max | Bonjour, qu'est-ce qui t'amène à me contacter ? | **première réplique enregistrée en base** (profil du personnage, autre sandbox) : hors code, hors de ce lot |
| 9 | Emma | quatre phrases de passage d'appel, toutes avec « … » | code |
| 2 | Emma | les deux ouvertures de `sandbox-ulrich`, avec « … » et une question | code |
| 1 | Emma | Salut, je suis Emma - tu es... qui ? | première réplique en base |
| 2 | Max | retour d'appel (« Me revoilà. On en était où ? », passage d'Emma) | code |

Les 56 % de questions en fin chez Max = 18 phrases du code + 10 de la première réplique en base.
Les 100 % de suspension chez Emma = phrases du code. « Attendez. Qu'est-ce que vous voudriez lui dire ? »
revient à l'identique parce qu'il n'existe que deux phrases par personnage et par registre.

## Proposition

Seules les lignes marquées « → » changent. Le reste est gardé tel quel.

### Ouvertures de `sandbox-ulrich`

| Qui | Aujourd'hui | Proposé |
|---|---|---|
| Max | Allô. Max à l'appareil. Je vous écoute. | (gardée) |
| Max | Oui, c'est Max. Qu'est-ce qui vous amène ? | → Oui, c'est Max. |
| Emma | Allô… c'est Emma. À qui je parle ? | (gardée : c'est la clé, égale à la première réplique du profil) |
| Emma | Oui… je suis là. Vous vouliez me parler ? | → Oui… je suis là. Je vous écoute. |
| Emma | — | + Allô, c'est Emma. (ajoutée) |

La première phrase de chaque liste sert de clé : elle doit rester égale à la première réplique
enregistrée du profil sur `sandbox-ulrich`, sinon la liste ne joue pas. Elle est donc gardée ; aucun
réglage n'est à changer. Le choix tire une phrase différente de celle de l'appel précédent.

### Emma reçoit l'appel de Max (premier passage)

| Aujourd'hui | Proposé |
|---|---|
| Allô… Max m'a passé l'appel. Je vous écoute. | → Allô, Max m'a passé l'appel. Je vous écoute. |
| C'est Emma. Vous étiez avec Max… Je suis là. | (gardée) |
| Max vient de me passer la ligne… Je vous écoute. | → Max vient de me passer la ligne. Je vous écoute. |
| Oui, Emma à l'appareil… Max m'a transmis l'appel. | → Oui, Emma à l'appareil. Max m'a transmis l'appel. |

Retour d'appel d'Emma et rappel direct : « Oui… c'est de nouveau Emma. Je vous écoute. » → « Oui, c'est
de nouveau Emma. Je vous écoute. » (tu et vous) ; « Me revoilà… » gardé. Max (« On en était où ? » au
retour) inchangé : une question au retour d'appel reste naturelle.

### Refus de passage (quand Max ou Emma ne passe pas encore l'appel)

Deux phrases ajoutées par personnage et par registre, sans question, pour que la même phrase ne
revienne plus une fois sur deux. Les deux phrases actuelles restent. La règle ne change pas : cette
friction n'arrive qu'une fois par appel, et jamais si le joueur a déjà dit pourquoi.

| Qui | Ajoutées (vous) | Ajoutées (tu) |
|---|---|---|
| Max | Je veux bien vous la passer. Dites-moi d'abord ce que vous lui voulez. · Avant de vous la passer, j'aimerais savoir pourquoi. | Je veux bien te la passer. Dis-moi d'abord ce que tu lui veux. · Avant de te la passer, j'aimerais savoir pourquoi. |
| Emma | Je peux vous le passer. Mais dites-moi d'abord ce que vous voulez lui dire. · Avant de vous le passer, j'aimerais comprendre pourquoi. | Je peux te le passer. Mais dis-moi d'abord ce que tu veux lui dire. · Avant de te le passer, j'aimerais comprendre pourquoi. |

## Effet attendu (compté sur les listes, sans modèle)

| Liste | Question en fin | Points de suspension |
|---|---|---|
| Ouvertures `sandbox-ulrich` (4 → 5) | 3 → 1 | 2 → 2 (sur 5) |
| Emma, premier passage (4) | 0 → 0 | 4 → 1 |
| Refus de passage (8 → 16) | 8 → 8 (sur 16) | 2 → 2 |

Rejoué sur les 62 ouvertures réelles, à fréquence égale : les questions en fin de Max passent de 28 à 10
(il reste la première réplique en base) ; la suspension d'Emma de 12 à environ 5 (une ouverture sur trois
et un passage sur quatre la gardent). L'effet réel ne se
verra que sur de nouveaux appels (`npm run eval:tics -- --mode appels --since …`) : le mode contrôle ne
rejoue pas les ouvertures.

## Hors de cette proposition

- La première réplique enregistrée en base (« Bonjour, qu'est-ce qui t'amène à me contacter ? ») : un
  réglage, pas du code.
- Les phrases de reprise après coupure (elles demandent de répéter : la question y est voulue) et
  d'attente (« Attendez. Une seconde. »).

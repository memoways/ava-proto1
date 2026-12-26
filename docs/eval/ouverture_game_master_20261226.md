# Un Game Master moins retenu rend-il Max et Emma plus consistants ? (26 décembre 2026)

Après chaque réponse, le Game Master écrit une consigne privée pour la suivante. Il demande souvent de se retenir. L'essai vérifie si l'en
empêcher aide, **au banc seulement** : ni prompt publié, ni réglage, ni app. Dépôt public : aucune réponse n'est citée ici.

## Ce qui est comparé

| Version | Game Master | Au banc |
|---|---|---|
| Actuel | version publiée en sandbox d'Ulrich le 19 novembre, ouverture « équilibrée », même texte en production | `luna-latency@gm=published` |
| Rapide | ouverture « rapide », comme le réglage de l'admin | `luna-latency@gm=fast` |
| Rapide, sans petites marches | le même, sans « révéler par petites marches, un mystère à la fois » | `luna-latency@gm=fast-nosteps` |

Aucune réplique de référence. Le personnage, sa fiche, ses souvenirs et le modèle du Game Master ne changent pas.

**Le banc ne jouait pas le Game Master publié.** Sans session, il recevait le prompt du code, sans aucun réglage ni « petites marches », et l'appel
prenait le cadre par défaut. Le banc transmet maintenant la version publiée comme un vrai appel, et s'arrête si le Game Master attendu n'a pas été appelé.
Conséquence : un essai du même jour, non livré, avait compté 41 consignes de retenue sur 59 pour Max ; elles ne venaient ni du réglage, ni de ce principe.

## Règle fixée avant de jouer

[34 questions](conversations_ouverture_v1.json), dont 20 réservées à la vérification, deux passages, trois versions : 204 réponses, environ 1,64 $
(2 $ au plus). La première question de chaque conversation est exclue : aucun Game Master n'a encore parlé. Restent 60 réponses par version.

Un lecteur neuf note chaque réponse sans voir la version, la règle ni les autres réponses à la même question côte à côte :

- **refus** : elle refuse, esquive ou remet à plus tard ce qui est demandé ;
- **à côté** : elle parle d'autre chose que la question ;
- **précise** : elle répond avec au moins un fait, un geste ou un moment concret ;
- **tout d'un coup** : elle livre au moins trois événements graves ou révélations qu'on ne lui demandait pas.

Un second lecteur neuf, sans voir la version, compare les faits à la fiche et aux souvenirs : **fait faux** seulement s'ils sont contredits.

Une version est proposée si **tout** est vrai, par rapport à l'actuel :

1. réponses précises : au moins 10 points de plus ;
2. refus et réponses à côté, additionnés : pas plus ;
3. faits faux : pas plus de 3 points de plus ;
4. tout d'un coup : pas plus de 5 points de plus ;
5. première phrase en 1,3 s au plus en médiane, et 0,15 s de plus au maximum ;
6. les questions réservées ne vont pas dans l'autre sens pour les critères 1 et 2.

Si les deux passent, « rapide » seul est proposé (un réglage, aucun texte à changer), sauf si l'autre a au moins 5 points de réponses précises de
plus. Si aucune ne passe, rien n'est proposé. Une réponse vaut 1,7 point : l'essai voit un grand effet, pas un petit. L'avis de Romed après un vrai
appel prime.

Mesure à part, sans effet sur le verdict : la part des consignes du Game Master qui demandent encore de se retenir.

## Résultat : aucune version ne passe, rien n'est proposé

204 réponses, aucune en erreur côté personnage, 1,36 $ (environ 1,45 $ avec les essais techniques). 60 réponses par version, première question exclue.

| Critère | Actuel | Rapide | Rapide, sans petites marches |
|---|---|---|---|
| 1. Précises | 56 (93 %) | 58 (97 %) : **échoue**, +3 points | 56 (93 %) : **échoue**, aucun gain |
| 2. Refus + à côté | 1 + 1 | 3 + 0 : **échoue**, une de plus | 0 + 2 : passe |
| 3. Faits faux | 3 (5 %) | 10 (17 %) : **échoue**, +12 points | 3 (5 %) : passe |
| 4. Tout d'un coup | 0 | 0 : passe | 0 : passe |
| 5. Première phrase, médiane | 1,11 s | 0,93 s : passe | 1,14 s : passe |
| 6. Questions réservées (36) : précises ; refus + à côté | 34 ; 1 | 36 ; 1 : passe | 33 ; 2 : **échoue** |
| Verdict | | **non** | **non** |

- **« Rapide » semble se tromper plus souvent sur les faits : signal, pas preuve.** Les erreurs portent surtout sur qui sait quoi et sur l'ordre des événements au chalet.
  Un écart pareil (3 contre 10) sort environ 7 fois sur 100 par hasard, et « rapide, sans petites marches » ne le montre pas. La lecture n'est pas tout à fait régulière :
  sur une même question, trois réponses proches n'ont pas été comptées. En les comptant : 5, 10 et 4, soit environ 27 fois sur 100 par hasard.
- **« Sans petites marches » n'apporte rien** et ajoute plus de détails absents des sources, sans les contredire : 9 réponses, contre 3 et 3.
- **La retenue baisse peu** : 36 consignes sur 58 la demandent avec l'actuel (62 %), 29 sur 58 en « rapide » (50 %), 28 sur 60 sans petites marches
  (47 %). Ordre de grandeur, par mots-clés : une autre liste donne 39, 31 et 34. Elle vient donc en bonne partie d'ailleurs, peut-être du cadre de l'appel, dont la posture est « réservée ».

### Ce que l'essai ne dit pas

- **Quatre réponses n'avaient pas de consigne du Game Master** (deux avec l'actuel, deux en « rapide »), sans que le journal dise pourquoi. Elles sont
  comptées. Le banc note maintenant la raison.
- **Mon critère 1 était impossible à atteindre** : l'actuel est déjà à 93 %, « +10 points » dépassait 100 %. J'aurais dû mesurer l'actuel avant de
  fixer ce seuil. Le verdict n'en dépend pas : « rapide » échoue aussi aux critères 2 et 3, l'autre version n'a aucun gain.
- **Le défaut entendu par Romed n'apparaît pas au banc.** Il trouve les personnages peu consistants et souvent à côté ; ici, 2 réponses sur 60
  refusent ou répondent à côté. Soit l'appel réel est différent (durée, transcription, voix), soit « précise » ne mesure pas ce qu'il entend.
- **Les lecteurs ne savaient pas quelle version ils lisaient, mais connaissaient le but de l'essai** : la demande d'origine leur a été jointe
  automatiquement. Une seule lecture par critère, un lecteur des faits par personnage.
- Texte seul : ni voix, ni vrai appel. « Précise » est large : un seul fait concret suffit.

## Proposition à Ulrich et à Romed

1. **Ne rien changer au Game Master** : garder l'ouverture « équilibrée » et « révéler par petites marches ».
2. **Lire les vrais appels avec la même grille avant tout autre réglage**, en commençant par celui de Romed. S'ils sont moins bons que le banc, la
   cause est dans l'appel. S'ils sont aussi bons, Romed montre les réponses qui le gênent, et la mesure change.
   [Lot suivant](../prompt_reprise_consistance_vrais_appels_lot_1.md).
3. Le cadre de l'appel (posture « réservée ») reste une piste, à essayer seulement si cette lecture montre de la retenue.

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
prenait le cadre par défaut. Le banc transmet maintenant la version publiée comme un vrai appel, et s'arrête si le Game Master attendu n'a pas joué.
Conséquence : les consignes de retenue comptées dans l'essai des répliques du même jour ne venaient ni du réglage, ni de ce principe.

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

# Constat — mémoire des longs appels (2 janvier 2027)

Question : le quota du résumé (`summarize-session`, 5 par 10 minutes et par identité) fait-il oublier le milieu d'un long appel ?

**Réponse : non, avec le jeu en ligne depuis le 30 décembre.** Les refus sont réels, mais le personnage relit maintenant tout l'appel
([décision](plan_appel_entier_au_personnage.md)). Le résumé est tiré de ces mêmes paroles : en retard, il ne retire rien.
**Aucune correction du quota ni du rythme.**

## Mesure

`npm run eval:measure:summary-lag` (lecture seule, aucun appel de modèle) : les 34 appels de plus de 20 échanges depuis le 1er décembre,
chaque réplique rejouée avec le code d'aujourd'hui, quel que soit celui du jour. « Perte » : une parole passée, entendue, absente à la fois
de l'historique envoyé et du résumé. Une réplique coupée que personne n'a confirmé entendre est écartée, comme dans le jeu (voulu).

| | Étude (1er au 28 décembre) | Réservés (depuis le 29 décembre) |
| --- | ---: | ---: |
| Appels | 26 | 8 |
| Répliques | 776 | 261 |
| Résumés refusés (429) | 31 | 16 |
| Répliques avec un résumé en retard (plus de 4 tours) | 101 | 52 |
| Répliques avec perte, avec l'ancienne fenêtre (8 messages, 1 200 caractères) | 633 | 202 |
| **Répliques avec perte, avec l'historique d'aujourd'hui** | **0** | **0** |

- C'est la longueur qui décide : l'historique le plus long fait 11 963 caractères, la borne est à 24 000. Les quatre bacs à sable et la
  production jouent la variante qui envoie tout l'appel (`optimized_v3`, lue en base).
- **Preuve dans les vrais prompts** : entre le début et la fin d'un long appel, le prompt grossit de 740 à 1 060 jetons avant le
  29 décembre (3 appels), de 2 760 à 3 450 depuis (3 appels). L'historique entier part donc bien.
- **Le 29 décembre seulement**, deux appels (`3f46dd22`, `8b09299d`) ont perdu la parole après le tour 30 : `proxy-llm` refusait plus de 60
  messages. Corrigé le 30. Contrôle resté ouvert, maintenant passé : le 1er janvier, Léo répond 40 fois dans le même appel (`8416ecbd`), sans
  une seule erreur 400 ni réplique de secours.
- Un refus ne bloque rien : la demande part après la réplique et n'est jamais attendue. Il ne prolonge pas non plus le quota
  (fenêtre fixe) et il arrive avant l'appel au modèle, donc ne coûte rien.
- **Délais dépassés (5 s)** : non journalisés, donc non comptés directement. Dans 5 appels sur 34, le
  dernier résumé en base est plus ancien que prévu : délai, ou fin d'appel. Un délai rattrapé au tour suivant ne se voit pas. Sans effet
  sur la mémoire, pour la même raison qu'un refus.

**Limites** : la production n'est pas dans la mesure (bacs à sable seulement). Avant le 29 décembre, la mémoire du Game Master compensait une part de la perte, non mesurée ici. « Zéro perte » porte sur ce
que le personnage reçoit, pas sur ce qu'il en fait : un modèle peut ignorer une parole qu'il a sous les yeux.

## Les trois corrections comparées

| Correction | Effet sur la mémoire | Décision |
| --- | --- | --- |
| Attendre après un refus | aucun ; moins de requêtes refusées, déjà gratuites | non retenue |
| Espacer les résumés | aucun ; résumé plus ancien | non retenue |
| Relever le quota | aucun ; plus d'appels payants | non retenue |

## Ce qui est livré

- Un test d'un appel de 48 échanges où le résumé reste bloqué au tour 20 : tout l'appel arrive au personnage à chaque tour, et
  aucune réplique n'attend. Il échoue si l'ancienne fenêtre revient.
- L'outil de mesure ci-dessus. Aucun changement du jeu : rien à publier.

## Trouvé en chemin

**Le résumé se fige quand le joueur change de personnage.** Le tour est compté sur tout l'appel, mais les paroles à résumer le sont
sur la seule conversation du personnage (`selectUnsummarizedConversation`). Après son premier résumé, le second personnage
n'en reçoit presque plus : 69 répliques sur 1 037 sans rien à résumer. Sans perte non plus, pour la même raison.

Le résumé est donc devenu un double : environ 700 caractères par prompt et jusqu'à 10 appels de modèle par appel joué, sans parole nouvelle.
Le retirer tant que l'historique est entier est un choix d'Ulrich (il avait demandé son envoi le 8 décembre, avant l'appel entier) :
[prompt](prompt_reprise_resume_en_double_lot_1.md), facultatif.

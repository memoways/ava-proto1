# Variété des conversations — appels réels

- Date : 2026-12-19 · règles `2026-12-19.1` (src/services/conversationVariety.ts).
- **Comptage de mots, approximatif** : la même idée dite autrement n'est pas vue ; une formule peut être juste à sa place.
- Appels : `sandbox-ulrich`, `sandbox-romed`, `sandbox-benoit`, `sandbox-julien`, du 2026-12-01 au 2026-12-19T12:00 (started_at, UTC) ; 82 sessions en « fr » lues. Production non lue.
- Texte réellement entendu (la partie coupée d'une réplique interrompue est retirée) ; une ouverture (ligne sans question avant, ou début d'appel) est comptée à part.
- Répliques fixes de l'application retirées : 10. Sortie brute : `output/eval-judge/tics-2026-12-19T12-45-52-948Z-appels.json` (non versionnée).

## Répétition (Max 725 répliques, Emma 153, 78 appels)

| Mesure | Max | Emma |
|---|---|---|
| Commence par les mêmes 3 mots qu'une de ses 10 répliques précédentes de l'appel | 5 % (32/654) | 7 % (9/137) |
| Redit 5 mots de suite d'une de ses 10 répliques précédentes de l'appel | 11 % (70/654) | 15 % (21/137) |
| Redit 5 mots de suite d'un de ses 5 appels précédents | 34 % (223/663) | 26 % (36/136) |
| Redit 5 mots de suite dits par l'autre personnage dans l'appel | 15 % (4/27) | 12 % (3/26) |
| Contient au moins une formule « IA » de la Bible | 66 % (480/725) | 78 % (120/153) |
| Formules « IA » par réplique | 0,95 | 1,14 |

## Ressemblance entre Max et Emma

- Réplique rendue au bon personnage d'après ses seuls mots : **73 %** (50 % = voix confondues, 100 % = toujours reconnaissable).
- Proximité des mots de Max et d'Emma : **82 %** ; entre deux moitiés des appels d'un même personnage : 87 %. Plus les deux chiffres sont proches, plus les voix se confondent.
- Noms, lieux, liens de parenté et mots de l'intrigue retirés : ils disent de quoi on parle, pas comment.

## Lecture

- **Le défaut ressenti se voit, surtout d'un appel à l'autre** : 34 % des répliques de Max et 26 % de celles d'Emma redisent
  mot pour mot un bout d'un de leurs cinq appels précédents. Dans un même appel : 11 % et 15 %.
- « Je ne sais… » ouvre au moins une réplique dans 42 appels sur 78 ; « Emma est dans la cuisine » revient dans 29.
- Max et Emma se ressemblent : leurs mots sont proches à 82 %, quand deux moitiés des appels d'un même personnage le sont à 87 %.
- **Réserve** : les testeurs posent souvent les mêmes questions, et un fait juste se redit avec les mêmes mots (« Léo me l'a pris
  des mains »). Une part de ces redites est donc normale. Seule la comparaison des modèles sur les mêmes questions dira laquelle
  vient du modèle.
- Emma a peu de répliques (153), et seuls 9 appels font parler les deux personnages : la ligne « dits par l'autre
  personnage » (27 et 26 répliques) est trop petite pour conclure.

## Suites de mots les plus redites d'un appel à l'autre

| Suite de mots | Appels | Qui |
|---|---|---|
| « emma est dans la cuisine » | 29 | Max |
| « qu'elle etait devenue un garcon » | 27 | Max et Emma |
| « leo me l'a pris des » | 19 | Max |
| « a dit qu'elle etait devenue » | 17 | Max et Emma |
| « l'a prise dans ses bras » | 16 | Max |
| « de la cellule de soutien » | 15 | Max et Emma |
| « leo a tire sur karine » | 15 | Max et Emma |
| « sur emma puis sur ava » | 15 | Max |
| « j'ai pointe le fusil sur » | 14 | Max |
| « le fusil dans les mains » | 14 | Max |
| « le fusil sur emma puis » | 14 | Max |
| « il y a eu des » | 13 | Max et Emma |
| « puis sur ava leo me » | 13 | Max |
| « anne et moi avons tire » | 12 | Max |
| « il y a cinq jours » | 12 | Max |

## Débuts de réplique les plus fréquents

| Suite de mots | Appels | Qui |
|---|---|---|
| « je ne sais » | 42 | Max et Emma |
| « hier devant le » | 13 | Max et Emma |
| « je ne comprends » | 12 | Max et Emma |
| « parce que je » | 11 | Max et Emma |
| « non je ne » | 10 | Max et Emma |
| « je je ne » | 7 | Max et Emma |
| « je ne peux » | 7 | Max et Emma |
| « oui je t'entends » | 7 | Max et Emma |
| « a l'hotel il » | 6 | Max |
| « apres on est » | 6 | Max |
| « devant le chalet » | 6 | Max |
| « il y a » | 6 | Max |
| « je sais pas » | 6 | Max |
| « j'ai pointe le » | 5 | Max |
| « je suis dans » | 5 | Max et Emma |

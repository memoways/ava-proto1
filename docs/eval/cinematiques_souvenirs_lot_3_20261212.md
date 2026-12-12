# Cinématiques-souvenirs, lot 3 : banc avant / après (12 décembre 2026)

`npm run eval:cinematics` (avant, réglage éteint) puis `npm run eval:cinematics -- --rules souvenirs` (après,
`MEMORY_LINK` allumé en mémoire, rien enregistré). Environnement `sandbox-ulrich`, modèle `openai/gpt-5.6-luna`,
2 passages, corpus reconstruit le jour même : **79 tours, 6 sessions, 19 lignes de retour** (78 tours lisibles).
Coût : 0,068 $ avant, 0,068 $ après (dernière version) ; trois versions intermédiaires à 0,044 $, 0,058 $ et 0,067 $.

**Fiches lues** : 19 cinématiques sur 49 ont des souvenirs (« Timeline », reportés le 12 décembre vers 15 h 20).
**Aucune** n'a encore de « Jour du film », de « Lieu » ni de case « Ambiance » : le jour d'une vidéo vient donc seulement
de ses souvenirs. Le banc lit les souvenirs donnés au personnage à chaque tour dans le journal de l'appel
(`pipeline.prompt.souvenirRefs`) : 40 tours sur 78 racontent un souvenir qui a sa cinématique.

Chaque nombre compte les deux passages (un tour = 2 lignes). « Chaîne » : avec l'espacement et les vidéos déjà vues ;
« Sélecteur » : sur toutes les vidéos du personnage.

| Indicateur | Chaîne avant | Chaîne après | Sélecteur avant | Sélecteur après |
|---|---|---|---|---|
| Contresens (vidéo notée 0 remontrée) | 2 / 2 | 2 / 2 | 2 / 2 | 2 / 2 |
| Souvenirs couverts | 12 / 80 | 13 / 80 | 18 / 80 | 21 / 80 |
| Moments manqués « Algorithme » retrouvés (vidéo nommée) | 4 / 8 | 3 / 8 | 6 / 8 | 5 / 8 |
| Vidéos notées bonnes retrouvées | 6 / 10 | 6 / 10 | 6 / 10 | 6 / 10 |
| Choisies par le niveau « souvenir » (sans modèle) | 0 | 8 | 0 | 16 |
| Lien d'ambiance | 0 | 0 | 0 | 2 |
| Vidéo montrée | 63 / 156 | 65 / 156 | 119 / 156 | 121 / 156 |

## Ce que ça dit

- **Contresens inchangé** : « Emma regard feu avec Max » (notée 0 « bien plus tard », 578ae76f t3) n'a ni souvenir ni
  jour dans sa fiche. Pour la garde, c'est une ambiance sans ancrage : elle ne peut pas la retenir. Il faut d'abord
  lui donner « Jour du film » (le brouillon du lot 2 la dit douteuse : J-5 ou J-4). Une version intermédiaire semblait
  l'éviter (0 / 2) : c'était le sélecteur qui changeait d'avis avec une autre liste, pas la garde.
- **Le niveau « souvenir » choisit juste là où il choisit** : « Max regarde le mort » (5f5b5e1b t8, notée bonne ; t7 ;
  f415da1b t7), « Max s'effondre fin du film » (c206c164 t8, moment manqué), « Max avec la voiture qui s'ouvre »
  (578ae76f t4, moment manqué ; bloqué dans la chaîne par l'espacement). Ces choix ne coûtent ni appel ni attente.
- **Moments manqués** : -1 dans la chaîne, dû à un dépassement de délai du sélecteur (c206c164 t4) au premier
  passage ; le second passage le retrouve.
- **Gain faible sur les souvenirs couverts** (+1 et +3) : la règle est volontairement stricte (voir ci-dessous).

## Corrigé pendant le lot

Un souvenir **donné** au personnage n'est pas toujours celui qu'il **raconte** (la recherche en fournit trois). Première
version : « Max regarde le mort » montrée quand Max parle du fusil (c206c164 t5, la vidéo notée bonne était « figés
avec coup de feu »). Le niveau « souvenir » exige maintenant que la réplique reprenne un mot concret écrit par
l'équipe sur la vidéo (titre, contexte, description ; jamais la description automatique de l'image) et rare dans le
catalogue. Le mot « mains » (« Léo me l'a pris des mains » ↔ « les mains ouvertes ») ne suffit plus. Après : le
sélecteur montre « Max avec son fusil » à ce tour.

| Version | Souvenir (chaîne) | Souvenirs couverts (chaîne) | Contresens |
|---|---|---|---|
| Souvenir donné, sans écho | 30 | 30 / 80 | 0 / 2 (hasard du sélecteur) |
| Écho sur tout texte de la vidéo | 18 | 18 / 80 | 1 / 2 |
| Écho rare, texte de l'équipe (livré) | 8 | 13 / 80 | 2 / 2 |

## Limites

- Le jour raconté est celui du souvenir daté le mieux classé ; dans c206c164 t5 (souvenirs J-3.08, J-3.16, J-1.14),
  il vaut J-3 alors que Max parle du fusil (J-1) : la garde a retiré « figés avec coup de feu » (J-1) des candidates.
  Prudent, mais à suivre quand les jours seront saisis.
- Le corpus reste petit (19 retours, 2 notes 0) ; l'ambiance ne trouve presque rien tant qu'aucune vidéo n'a
  d'émotion ni la case « Ambiance ».
- Aucun appel réel : le réglage reste éteint partout.

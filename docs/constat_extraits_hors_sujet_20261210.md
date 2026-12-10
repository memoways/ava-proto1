# Extraits sans rapport avec le souvenir raconté, constat du 10 décembre 2026

Lecture seule de l'appel `f014f1db-8069-4af9-88c7-3542307420dd` (`sandbox-ulrich`, Max, français, 9 min, site sur
`70f05a72`). Aucun code, aucun réglage, aucune écriture Notion. Signalé par Ulrich pendant l'appel : « ce que tu me
racontes et ce que j'ai vu, ce n'est pas la même chose ».

## Les six vidéos montrées (`experience_events`, `cinematic_recommended` / `cinematic_played`)

| Tour | Ce que Max racontait | Vidéo montrée | Lien retenu par le sélecteur | Source, confiance | Verdict |
|---|---|---|---|---|---|
| 3 | Hier devant le chalet : Agotha braque un pistolet sur Emma, Max prend le fusil | « homme inconnu devant le chalet » | « Agotha tenait un pistolet braqué vers Emma » ↔ « C'est quoi ce fusil ? » | extraits, 0,97 | **Faux** : autre moment, lien sur l'arme |
| 4 | Hier : Peter, Anne, Léo, Louise, les coups de feu | « Max, Emma et Leo figés avec coup de feu » | « après, il y a eu les coups de feu » ↔ description de l'image | incrustation, 0,86 | À confirmer par Ulrich |
| 6 | Karine court vers Louise pour la contaminer, Léo tire | « protogyne se bat pour l'égalité » | « pour la contaminer » ↔ « Tu as pas compris encore ? » | extraits, 0,98 | **Faux** : aucun mot concret commun |
| 8 | Devant le chalet, hier (reprise) | « ils voient la maison des voisins » | « devant le chalet » ↔ « Il y a un chalet là-bas » | extraits, 0,88 | **Faux** : autre chalet, autre moment |
| 12 | Question du joueur sur l'hôtel | « Max tue un protogyne à l'hôtel » | « ce qui s'est passé devant à l'hôtel » ↔ description | extraits, 0,98 | Juste |
| 17 | Le corps sous l'abri | « Max regarde le mort » | « le corps était là, sous l'abri » ↔ description | incrustation, 0,98 | Juste |

Trois faux sur six, tous du sélecteur d'extraits, dialogue parlé, montrés 17 à 25 s après la décision (après la
réplique). Les verdicts sont ceux de l'agent à partir des titres et des liens ; Ulrich a confirmé le problème à
l'oreille, pas vidéo par vidéo.

## Ce que le code fait aujourd'hui (relu, non modifié)

- Le lien exigé est textuel : une citation de la réplique (ou de la question) reliée à une phrase du dialogue ou de
  la description de l'extrait, avec un mot spécifique commun, ou sans mot commun si la confiance du modèle est haute
  (`src/services/overlayVideoSelector.ts`, `paraphraseAccepted`). Le tour 6 est passé par cette porte.
- Les souvenirs attachés à l'extrait (`video_triggers.memory_refs`) servent à préférer et à écarter un extrait d'un
  autre jour (`extractOutOfChronology`, `extractSharedMemoryRefs` dans `src/services/extractSelection.ts`), mais un
  extrait sans souvenir attaché n'est jamais écarté, et partager un souvenir avec le tour n'est pas exigé.
- Rien ne vérifie que l'extrait montre le même moment (jour, lieu, personnes) que le souvenir raconté.

## Autres défauts vus dans le même appel (non traités)

- Max répète mot pour mot sa réplique précédente à deux reprises (messages 23 et 25, 29 et 31 du journal).
- Max « sait » qu'une vidéo a été vue et s'en excuse : le bloc des dernières vidéos vues lui est donné par
  conception (`watchedVideos`, `prd4Orchestrator`). À décider par Ulrich : le lui laisser ou non.
- Après la remarque du joueur, Max dit « j'ai mélangé » alors que son récit était cohérent : c'est la vidéo qui
  était fausse.

## Sans rapport avec le lot latence

Le choix d'un extrait se fait après la réplique, à partir de la réplique et des souvenirs du tour. Le lot 1 ne
change ni l'un ni l'autre à texte égal, et la recherche anticipée n'a servi que 3 tours de cet appel.

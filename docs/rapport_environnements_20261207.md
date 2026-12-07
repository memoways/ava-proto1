# État des cinq environnements — 7 décembre 2026

Pour la discussion Ulrich / Benoît / Romed : **qu'est-ce qui doit être pareil partout, qu'est-ce qui reste à chacun ?**
Lu le 7 décembre 2026 vers 21 h (base Lovable, lecture seule), puis vérifié dans le nouvel écran Admin › Expérience ›
**Comparer les environnements**, ouvert en local sur les vraies données. Rien n'a été modifié.

Comment lire : « défaut » veut dire que personne n'a rien enregistré, le code décide. L'orchestration (cadre bénévole,
Game Master) est propre à chaque environnement : c'est la version publiée qui compte (production n° 8, Ulrich n° 16,
Romed n° 14, Benoît n° 15, Julien n° 9).

## En bref

- **21 réglages diffèrent**, 18 sont identiques partout, 14 sont propres par nature (sortie voix ou avatar, appareils,
  langues, base d'évaluation).
- **Ulrich joue une autre expérience que tout le monde.** Il est le seul à avoir : le cadre bénévole, les extraits et
  cinématiques « À la phrase repère », la recherche de souvenirs fusionnée, des répliques jusqu'à 700 jetons, le modèle
  le plus rapide, la voix pendant la génération, le rythme des émotions réglé. Tout ce qui a été écouté et réglé dans
  les lots 13 à 17 n'existe que chez lui.
- **Benoît, qui mène la campagne du 11 au 26 décembre, n'a aucun de ces réglages.** Ses testeurs jouent sans cadre
  bénévole (le personnage ignore le rôle que le joueur croit avoir), avec des extraits pendant la parole, la recherche
  simple et des répliques limitées à 360 jetons.
- Romed et Julien ont chacun un mélange différent (voir le tableau).

## Ce qui diffère (doit-il être commun ?)

| Réglage | Production | Ulrich | Romed | Benoît | Julien |
|---|---|---|---|---|---|
| **Cadre bénévole des personnages** | non | **oui** | non | non | non |
| Modèle du Game Master | gemini-2.5-flash | gpt-5.6-luna | gpt-5.6-luna | gpt-5.6-luna | gemini-2.5-flash |
| Longueur maximale d'une réplique | 360 | **700** | 360 | 360 | 360 |
| Fournisseur du modèle du personnage | défaut | **le plus rapide** | défaut | défaut | défaut |
| Rythme des émotions par personnage | défaut | **réglé** (Max sans éclat, Emma avec) | défaut | défaut | défaut |
| Recherche fusionnée des souvenirs | non | **oui** | non | non | non |
| Vivier de souvenirs cherchés | 11 | **30** | 11 | 11 | 11 |
| Extraits du film actifs | non | oui | oui | oui | non |
| Moment de l'extrait | pendant la parole | **à la phrase repère** | pendant la parole | pendant la parole | pendant la parole |
| Espacement des extraits | 2 tours | **1 tour** | 2 | 2 | 2 |
| Présentation des cinématiques | coupe l'appel | pendant la réplique | pendant la réplique | pendant la réplique | coupe l'appel |
| Calage des cinématiques sur la phrase repère | non | **oui** | non | non | non |
| Espacement des cinématiques | 3 tours | 3 | 4 | 2 | 4 |
| Tours avant la 1re cinématique | 3 | 2 | 4 | 2 | 4 |
| Cinématiques muettes au téléphone | non | **oui** | non | non | non |
| Format des vidéos au téléphone | image entière | image entière | image entière | **portrait** | image entière |
| Fin de parole (mains libres) | 900 ms | 850 ms | 950 ms | 800 ms | 950 ms |
| Délai en plus sur une hésitation | 700 ms | 650 ms | 700 ms | 550 ms | 700 ms |
| Voix pendant la génération | non | **oui** | non | non | non |
| Sortie vocale incrémentale | **oui** | non | non | non | non |
| Questions complémentaires du questionnaire | aucune | **6** | aucune | aucune | aucune |

## Ce qui est déjà pareil partout

Modèle du personnage (gpt-5.6-luna), température 1,4, consigne `optimized_v3`, fiche entière, états de parole actifs,
4 souvenirs donnés, mode et repères de temps du Game Master, cinématiques permises, Max et Emma joignables,
cinématiques actives, 2 tours avant le premier extrait, lien extraits ↔ souvenirs, 2 extraits avant une vidéo
transformée, durée de 960 s, raccourci d'appel après 6 échanges, questionnaire conversationnel affiché.

## Ce qui reste à chacun (par nature)

| | Production | Ulrich | Romed | Benoît | Julien |
|---|---|---|---|---|---|
| Sortie | avatar vidéo | **voix seule** | avatar vidéo | avatar vidéo | avatar vidéo |
| Avatar général | Tavus | Tavus | Anam | Tavus | Anam |
| Avatar de Max / d'Emma | général | aucun / Anam | Anam / Anam | Tavus / Anam | général |
| Moteur de voix | Gradium | ElevenLabs | ElevenLabs | ElevenLabs | ElevenLabs |
| Ordinateur | réglage général | réglage général | **avatar** | réglage général | réglage général |
| Téléphone / tablette | voix / réglage général | idem | idem | idem | idem |
| Anglais, allemand | fermés | sandbox | sandbox | sandbox | fermés |
| Base d'évaluation | aucune | même base Notion pour les quatre sandbox | | | |

## Trois remarques

1. **« Un seul passage Max ↔ Emma chez Benoît » n'a plus d'effet.** Ce réglage a été retiré le 2 décembre (appel par
   boutons) ; la valeur reste dans les anciennes versions mais l'app l'ignore. Le raccourci qui le remplace (appeler
   l'autre personnage après 6 échanges) est le même partout.
2. **La production n'est la référence de rien.** Elle n'a ni extraits, ni cinématiques pendant la réplique, ni cadre
   bénévole, mais c'est la seule avec la sortie vocale incrémentale. Les sandbox ont chacune leur propre ligne pour
   presque tout : changer la production ne changerait presque rien chez elles.
3. **Une différence de lecture existe dans le code** : quand une sandbox a sa propre ligne de réglages, l'appel la
   prend entière et un champ qui y manque prend la valeur du code, pas celle de la production (l'Admin, lui, montre la
   production). Aujourd'hui aucun réglage du tableau n'est touché ; l'écran le signalerait par ⚠.

## À décider (Ulrich, Benoît, Romed)

Pour chaque ligne de « Ce qui diffère » : la valeur commune, ou « reste individuel » avec la raison. Proposition de
départ : les valeurs d'Ulrich (ce qui a été écouté), sauf ce qui dépend de la sortie (voix pendant la génération :
sans effet en avatar). La sandbox de Benoît suit d'abord la décision du lot 2 de la campagne
([configuration proposée](configuration_campagne_tests_decembre.md#3-configuration-proposée-à-valider)) ; l'alignement
de toutes les sandbox (S2 lot 2) vient après la campagne.

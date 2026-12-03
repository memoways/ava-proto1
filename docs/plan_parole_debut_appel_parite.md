# Début d'appel, ton sur les morts, parité des sandbox (lot 8)

3 décembre 2026. Suite du [diagnostic des deux essais](diagnostic_deux_sandbox_20261203.md). Base lue par Lovable
(sandbox seulement en valeurs), aucune écriture, aucun appel payant. Une première lecture qui incluait la
production a été refusée par le garde-fou de l'outil et refaite limitée aux sandbox ; seul un inventaire des noms
de clés (avec empreintes, sans valeurs) a couvert tous les environnements.

Publication relue le 3 décembre : `proto1.parle-a-ava.com` et `ava-proto1.lovable.app` servent `6bbf2f98`
(`data-commit-sha`). Le lot 7 est donc publié. Rien écouté depuis.

## 1. Une réponse annulée ne doit pas faire avancer le crescendo

### Ce qui se passe

La limite d'une réplique dépend du rang de la phrase du joueur avec ce personnage (`prd4Orchestrator.ts`,
`characterExchange`) : phrases 1 à 4, 3 phrases / 40 mots ; dès la 5e, 5 / 70. Toute phrase du joueur est
comptée, même si sa réponse n'a jamais été entendue.

Session `fcd2eb8a` : la réponse à « Bonjour Max. Ici, c'est Frederick » a été coupée après environ 0,4 s de voix.
La question sur les morts a été traitée comme la 5e phrase (5 / 70) alors que Max n'avait répondu que trois fois.

### Mesure (sandbox-ulrich et sandbox-romed, depuis le 26 novembre)

30 phrases de joueur sur 323 n'ont aucune réponse enregistrée comme entendue (27 sur 244 chez Ulrich, dans 13
sessions sur 26 ; 3 sur 79 chez Romed).

Piège : en voix ou avatar non progressifs, une réponse coupée net est enregistrée « rien livré » même après
plusieurs secondes de voix. Sur les réponses annulées retrouvées dans la télémétrie, les durées de voix avant la
coupure se répartissent en deux groupes : aucune ou jusqu'à 1,1 s, puis 3,1 à 13,3 s. Cela concerne aussi
l'historique du personnage (il ne « sait » pas avoir dit ce que le joueur a entendu) : défaut distinct, non corrigé
dans ce lot.

### Règle proposée

Une phrase du joueur compte comme échange si sa réponse a été entendue : du texte livré, ou au moins 2 secondes de
voix avant la coupure. Sinon elle ne compte pas (annulée, jamais lancée, fragment sans réponse). Un salut d'appel
n'est pas une réponse. Une phrase courte dont la réponse a été entendue compte. Seuil fixé dans le code.

Variante plus stricte : seul le texte livré compte (aucune donnée nouvelle, mais une réplique coupée après 13 s ne
compterait pas).

Effet sur `fcd2eb8a` : la question sur les morts aurait eu la limite 3 phrases / 40 mots. Aucune latence, aucun
appel ajouté.

## 2. Fin de parole et poussées de Max

### Fin de parole

| Environnement | Fin de parole / hésitation (ms) |
|---|---|
| sandbox-ulrich | 850 / 650 |
| sandbox-romed, sandbox-julien | 950 / 700 |
| sandbox-benoit (tests des 4 et 6 décembre) | 800 / 550 |

Décisions en écoute libre depuis le 26 novembre, interrompues moins de 4 s après la décision : 80 sur 311 chez
Ulrich (médiane 1,3 s après la décision), 95 sur 179 chez Romed (médiane 2,2 s). Aucune interruption n'est
enregistrée moins de 0,85 s après la décision (il faut trois mots reconnus). La pause réelle du joueur n'est pas
enregistrée : le gain d'un délai plus long ne se calcule pas avec ces données. Certaines interruptions sont de
vraies prises de parole.

Le délai s'ajoute tel quel avant chaque réplique (décision → premier son : médiane 2,9 s chez Ulrich, 4,1 s chez
Romed). 850 → 950 : +100 ms (+150 ms sur une phrase hésitante). 850 → 1200 : +350 ms.

**Proposition : ne rien changer chez Ulrich.** Aligner sandbox-benoit (800 / 550, le plus court) relève de la
parité ; aucune mesure ne montre que 950 / 700 coupe moins.

Piste de code, hors de ce lot : recoller la phrase du joueur aussi quand la réponse a été coupée avant d'être
entendue (aujourd'hui seulement pendant la réflexion).

### Poussées de Max (Admin › Atelier de parole › Tempérament vocal en jeu)

| Environnement | Moments chauds de Max |
|---|---|
| sandbox-ulrich (enregistré le 2 décembre) | contenus, un au plus toutes les 8 répliques, intensité moyenne, montée progressive |
| sandbox-romed, benoit, julien | jamais (défaut du code, décision du 27 novembre) |

Avec « jamais », « La digue cède » se joue tendu, posé, vitesse normale au lieu d'urgent, précipité, environ 1,08.
Le texte ne change pas ; aucune latence. L'énumération des tirs vient du texte : ce réglage ne la corrige pas.

**Proposition : « jamais » sur sandbox-ulrich** pendant les tests.

## 3. Parité des sandbox

Fiches Max et Emma identiques sur ulrich, romed et benoit (empreintes égales, situation actuelle comprise) ;
sandbox-julien n'en a pas.

### Écarts actuels

| Réglage | ulrich | romed | benoit | julien |
|---|---|---|---|---|
| Version Game Master publiée | n° 16, cadre actif | n° 14, cadre inactif | n° 15 (identique à romed) | n° 9, cadre inactif |
| Modèle du Game Master | gpt-5.6-luna | gpt-5.6-luna | gpt-5.6-luna | gemini-2.5-flash |
| Plafond de réplique (tokens) | 700 | 360 | 360 | 360 |
| Fournisseur LLM personnage | tri par latence | défaut | défaut | non réglé |
| Texte du modèle en flux | activé | non réglé | non réglé | non réglé |
| Fin de parole / hésitation | 850 / 650 | 950 / 700 | 800 / 550 | 950 / 700 |
| Moments chauds de Max | contenus | jamais | jamais | jamais |
| Vidéos : avant la première / entre deux | 2 / 3 | 4 / 4 | 2 / 2 | 4 / 4 |
| Extraits du film | activés | activés | activés | non réglé |
| Sortie | voix | avatar | avatar | avatar |

### Proposition (Ulrich décide)

- **Communs** (ils changent ce que le joueur vit) : version Game Master et cadre, modèles et plafond, fournisseur
  LLM, texte en flux, fin de parole et interruption, tempérament vocal, ouverture progressive, fréquence des vidéos
  et extraits, fiches.
- **Propres à chacun** : sortie voix ou avatar et fournisseur vidéo, services par appareil, langues ouvertes,
  affichage sur téléphone, base Notion d'évaluation.
- **Vue côte à côte** : un écran Admin en lecture seule « Comparer les environnements » (écarts surlignés, aucune
  copie automatique), lot suivant, sans migration à confirmer lors du lot. Variante : ce tableau régénéré à la
  demande par un agent.

## Décisions

Réponses d'Ulrich, 3 décembre 2026.

1. **Crescendo : règle des 2 secondes de voix, appliquée en code.** `crescendoExchange` (`speechPace.ts`) lit les
   reçus de livraison du personnage ; en voix ou avatar non progressifs, la durée audible d'une réplique coupée est
   désormais enregistrée (`audibleMs`). Les reçus plus anciens sans cette durée et sans texte livré ne comptent pas ;
   une réplique sans reçu compte. Qualité et gardes verts en local ; non écouté.
2. **Poussées de Max : sandbox-ulrich reste sur « contenus ».** Aucune écriture.
3. **Fin de parole : rien ne change.** Aucune écriture.
4. **Parité : plus tard, dans un lot à part.** Ulrich en parle d'abord avec Benoît et Romed (ce qui doit être commun,
   ce qui reste individuel) ; [tâche Notion](https://app.notion.com/p/42b62322e595810682eeef8c7c7fda66). Le tableau et la proposition ci-dessus servent
   de base. Aucun code.

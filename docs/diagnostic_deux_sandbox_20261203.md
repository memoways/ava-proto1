# Deux essais du 3 décembre : sandbox-ulrich et sandbox-romed (diagnostic, lecture seule)

Sessions `fcd2eb8a` (Ulrich, 14 h 30 UTC) et `11125140` (Romed, 14 h 28 UTC). Base lue par Lovable, aucune écriture,
aucun appel payant. Rien réécouté par l'agent.

## Vidéo du personnage

| Réglage (Admin, par environnement) | sandbox-ulrich | sandbox-romed |
|---|---|---|
| Sortie globale | Voix (`tts`, enregistré le 27 novembre) | Avatar en direct |
| Sortie sur ordinateur | Suivre le réglage global | Avatar |
| Vidéo de Max | « Pas de vidéo » | Anam |
| Fournisseur actif | Tavus | Anam |

La sortie globale « Voix » coupe la vidéo pour tout le monde (`callOutputMode.ts`) ; une fois remise sur la vidéo,
Max resterait en voix seule tant que sa fiche vidéo dit « Pas de vidéo ». Les vidéos en superposition ont joué dans
les deux essais (deux chez Ulrich, une chez Romed).

## Autres écarts

Fiches Max et Emma identiques (empreinte égale) : la synchro Notion n'explique pas l'écart.

| Réglage | sandbox-ulrich | sandbox-romed |
|---|---|---|
| Version Game Master | n° 16 « GM fort », cadre éditorial actif, continuité narrative 3 | n° 14, cadre éditorial inactif |
| Rugosité de Max | 3, profil d'état | 2, sans profil |
| Poussées de Max | « contained » (une poussée possible) | défaut du code : jamais |
| Phrase d'ouverture de Max | « Allô. Max à l'appareil. Je vous écoute. » | « Bonjour, qu'est-ce qui t'amène à me contacter ? » |
| Fin de parole / hésitation (ms) | 850 / 650 | 950 / 700 |
| Plafond de réplique (tokens) | 700 | 360 |
| Fournisseur LLM personnage | tri par latence | défaut |
| Texte du modèle en flux | activé | non réglé |
| Vidéos : avant la première / entre deux (tours) | 2 / 3 | 4 / 4 |

Aucun écran ne compare deux environnements (non cherché au-delà des réglages ci-dessus).

## Mot incompris

Réplique 5 : « …pour protéger Louise.cuntegn… ». Texte généré par le modèle, enregistré comme livré, voix en six
segments tous joués. Le défaut du lot 6 existe donc en direct, aussi en alphabet latin. Depuis le 1er novembre,
4 répliques sur 988 (3 avec un autre alphabet, 1 latine collée), dans `sandbox-ulrich` (2 novembre, 3 décembre),
`sandbox-benoit` (20 novembre), `sandbox-romed` (25 novembre). Le lot 6 n'en comptait qu'une.
Modèle `openai/gpt-5.6-luna`, fournisseur OpenAI, température 1,4 : cause non établie (la température est une
hypothèse). La trancher demande un rejeu d'environ 300 répliques par température, estimé à 2,70 $, non lancé.

Correctif appliqué avec l'accord d'Ulrich (lot 7, `stripTrailingGarble`) : à la fin d'une réplique, retirer (a) une queue contenant des
lettres hors alphabet latin après la ponctuation finale, (b) un mot collé sans espace après `.`, `!` ou `?` et
commençant par une minuscule, sans ponctuation propre ou resté en suspension. Tests sur les quatre rejeux et quatre cas
entendus, non-régression sur prénoms, allemand, anglais, espagnol. Un fragment ne remplissant aucune de ces deux formes
(mot latin séparé par une espace) passerait encore.

## Réponse trop violente sur les morts (réplique 5)

- État de voix « La digue cède » (urgent, précipité), proposé par le Game Master au tour précédent ; chez Ulrich les
  poussées de Max sont permises une fois, chez Romed jamais (déduit du code, intention vocale non enregistrée).
- Limite ouverte à 5 phrases / 70 mots : c'était la 5e phrase du joueur, dont un fragment coupé qui compte comme un
  échange (`prd4Orchestrator.ts`, `characterExchange`).
- Le texte énumère trois tirs avec les noms, contre la consigne injectée du Game Master (« sans réciter les faits »).
- Répliques suivantes sous « Bloqué » à la voix : plus calmes.

## Début interrompu et coupure

Écoute libre. « Bonjour Max. Ici, c'est Frederick » a été jugé fini ; la réponse de Max a commencé 2,8 s après la
décision et a été annulée environ 0,4 s plus tard, quand la suite (« J'aimerais savoir comment ») est arrivée, elle
aussi coupée avant la fin. C'est la coupure probable entendue. Max a ensuite répondu à une phrase incomplète.

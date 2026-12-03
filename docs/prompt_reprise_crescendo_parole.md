# Reprise — crescendo de la parole (3 décembre 2026)

Dépôt Ava `/Users/ulrich/CodeProjects/memoways/ava-proto1` (remote https://github.com/memoways/ava-proto1), en français.
Lis CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status, les six derniers commits de main, le début du CHANGELOG,
puis exécute uniquement ce lot.

## Demande d'Ulrich

Les personnages parlent trop longtemps, surtout au début, et livrent des informations sans raison de le faire. Il faut
un crescendo : taciturnes au début, parole difficile, puis ouverture progressive, réglable, avec un Game Master qui
ouvre et referme.

## Diagnostic (lecture seule, 3 décembre)

- Le lot 5 (#380, `f11c70e4`) a retiré du code la cible « deux à trois phrases » et porté le plafond à 180 mots
  (`LLM_MAX_TOKENS` 700 sur sandbox-ulrich selon l'audit ; réglage non relu depuis).
- Les fiches disent « une à trois phrases » mais autorisent jusqu'à quinze phrases pour un récit demandé.
- Session `dc977f76` (sandbox-ulrich, 11 h 34 UTC) : à la 3e prise de parole du joueur (« qui s'est passé hier devant
  le chalet »), Max répond environ 120 mots : fusil, transformation, contamination, Mona. La règle d'ouverture
  (`OPENING_PHASE_CONTEXT`, quatre échanges, « ne déballe pas ») était dans sa fenêtre et n'a pas suffi.
- La retenue par sujet (`relationshipEngine.ts`) ne reconnaît que les sujets nommés dans le message du joueur : le
  personnage peut livrer de lui-même les autres.
- Le conseil du Game Master arrive après le tour : vide aux tours 1 à 3, « sans réciter davantage les faits » au tour 4.
- Publication du lot 5 : non faite selon `etat_courant.md`. Ne pas publier avant ce lot sans accord explicite.

## Décision d'Ulrich (3 décembre) : échanges et Game Master

L'ouverture suit le nombre d'échanges et le jugement du Game Master. Appliquer le tableau ; ne pas redemander ce choix.

| Palier (par personnage) | Entrée | Plafond | Contenu |
|---|---|---|---|
| Début | échanges 1 à 4 | 3 phrases, environ 40 mots | parole difficile, au plus une information nouvelle, rien que la question n'appelle |
| Ça s'ouvre | dès l'échange 5 ; le Game Master peut retenir si le joueur brusque | 5 phrases, environ 70 mots | un fil à la fois |
| Confiance | palier `trust` du Game Master, pas avant l'échange 9 | celui de la fiche (180 mots au plus) | récit développé possible |

- Échanges et palier relationnel existants (`contact` / `link` / `trust`) ; aucun appel LLM en plus.
- La limite du tour remplace le plafond unique dans le format de sortie ; le code coupe en fin de phrase au-delà
  (même principe que la coupure après une question). Une question clôt toujours la réplique.
- Nombres et échanges réglables dans l'Admin ; manière de parler laissée aux fiches.
- La consigne de chaque palier couvre l'information livrée, pas seulement la longueur.
- Retouche Notion à proposer (Ulrich l'applique) : le récit jusqu'à quinze phrases ne vaut qu'une fois la confiance
  installée. Relire le texte exact dans les pages Max et Emma.

## Limites

Base Caractères Notion en lecture seule ; sandbox seulement pour les données ; aucune migration sans accord ; coût
annoncé avant tout appel payant ; publication et redéploiement Lovable seulement avec l'accord d'Ulrich ; Gami
DigiDouble exclu ; fichier étranger non suivi `docs/prompt_reprise_ci_fiabilite_tous_projets.md` à préserver. Tests
utilisateurs les 4 et 6 décembre.

## Validation et livraison

Tests unitaires (paliers, coupe, Emma repart au début), qualité et gardes, STORY, CHANGELOG, etat_courant, puis garde
`ship-pr`. Un seul lot, puis stop, avec le prompt du lot suivant sous la même obligation. En attente ensuite :
`docs/prompt_reprise_situation_actuelle.md`, puis `docs/prompt_reprise_parole_coherente_lot_6.md`.

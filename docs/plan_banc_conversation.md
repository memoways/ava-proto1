# Banc de conversation (chantier S1)

Chantier S1 de [plan_chantiers_structurels.md](plan_chantiers_structurels.md) : mesurer un changement de parole
avant de l'écouter. Lot 1 : rejouer un appel réel tour par tour. Lot 2 : scénarios fixes, mesures et juge.

## Lot 1 — rejeu fidèle d'un appel enregistré (4 décembre 2026)

### Usage

```bash
npm run eval:replay:call -- --env sandbox-ulrich --session 973aea25
```

Sans `--confirm-cost`, simulation gratuite : inventaire des entrées et rapport sans réplique rejouée. Avec
`--confirm-cost --max-cost-usd 0.10`, le code du checkout rejoue chaque réplique (`--repeats 1` à 5,
`--turns 2,3` pour quelques tours). Le coût estimé est affiché avant tout appel, et le script refuse si
l'estimation dépasse le plafond. Production refusée.

Sorties :
- rapport `docs/eval/replay_call_<date>_<session>.md` ;
- JSON brut `output/eval-judge/replay-call-*.json`, non versionné.

Le script ne fait aucune écriture en base, hors la ligne de coût `llm_usage` (`llm_as_judge`) de chaque appel au
modèle.

### Fonctionnement

- `src/services/callReplay.ts`, pur : reconstruit les entrées de chaque tour depuis le journal de la session et
  calcule les mesures :
  - longueur ;
  - phrases ;
  - tics de `replyTics.ts` ;
  - phrases déjà dites plus tôt dans l'appel.
- `scripts/eval-judge/callReplay.ts` : lit la session, les résumés, le texte des souvenirs et la configuration
  publiée, puis appelle `processPRD4Turn` sans session, avec de nouveaux `evaluationOverrides`.
  - Souvenirs figés (`frozenRagMatches`) : aucune nouvelle recherche.
  - Consigne réellement transmise au personnage : aucun nouveau Game Master (`skipPostTurn`).
  - État, mémoire, résumé, configuration publiée et instantané de parole viennent du journal.
  - Chaque réplique rejouée vérifie que la consigne transmise est identique à l'origine ; sinon le rapport le
    signale.
- Les overrides ne servent que sans session : un appel réel ne peut pas les prendre (test).

### Inventaire des entrées d'un tour

| Entrée | Dans le journal | Source |
|---|---|---|
| Phrase du joueur, historique, réplique d'origine (générée et entendue) | oui | `conversation_log`, reçu `delivery` |
| Consigne du Game Master transmise au personnage | oui, si le tour a son entrée Game Master | `gm_post_turn_log[].injected` |
| État du personnage (radar) joué | oui | `character_state_used` |
| Configuration publiée de l'expérience | oui | `orchestration_config`, sinon la version par son id |
| Souvenirs envoyés | oui (identifiants), texte relu | `pipeline.prompt.souvenirs`, table `embeddings` |
| Instantané de parole (rugosité, profil d'états) | oui, par session | `character_speech_runtime` |
| Mémoire structurée lue au tour | reconstruisible | deltas Game Master écrits avant le début du tour |
| États de parole récents | reconstruisible | `speech_state_played` des tours précédents |
| Temps écoulé | reconstruisible | `callStart.startedAt` |
| Résumé de session | reconstruisible si écrit avant le tour ou si aucun n'était dû ; sinon absent | `session_summaries` (écrasé à chaque résumé) |
| Palier de relation | reconstruisible (contrôlé contre `speech_relationship_tier`) | mémoire reconstruite |
| Réglages de jeu (rythme, recherche, niveau de fiche), modèle et LLM, profil joueur | absents : valeurs actuelles | — |
| Texte en flux, contexte vidéo, messages hors dialogue | absents | — |

Une mémoire est « approchée » quand le Game Master du tour précédent a fini moins de 1,5 s avant le tour suivant :
le personnage l'a peut-être lue, peut-être pas.

### Télémétrie proposée (non faite, sans migration)

Le plus petit ajout pour rendre l'appel entièrement rejouable est d'écrire, dans `pipeline` de chaque réplique (JSON
existant du journal) :
- `memory_last_turn` et le palier de relation lus au tour ;
- le niveau de fiche ;
- le modèle, la température et le plafond utilisés ;
- les versions des réglages de jeu.

Cela lève l'ambiguïté de la fenêtre de 1,5 s et les valeurs prises « actuelles ». La mémoire complète par tour
coûterait plus de place ; la reconstruire depuis les deltas suffit une fois `memory_last_turn` connu. À décider par
Ulrich, dans le lot 2 ou plus tard.

### Essai (4 décembre 2026)

L'essai porte sur l'appel `973aea25` (sandbox-ulrich, 12 h 49 UTC), et non sur un appel du lot 14 : aucun appel
n'avait encore eu lieu après la publication du lot 14. C'est l'appel d'écoute du lot 13. Il a été rejoué avec le
code actuel, qui inclut le lot 14, en 2 passages de 5 tours.

Coût : 0,0256 $ (annoncé ≈ 0,048 $). [Rapport](eval/replay_call_20261204_973aea25.md).

- Entrées :
  - consigne identique à l'origine sur les 10 répliques ;
  - palier reconstruit égal au palier enregistré sur les tours 1 à 4 ;
  - mémoire approchée aux tours 4 et 5 ;
  - aucune consigne du Game Master aux tours 2 à 4 : il avait fini après le début du tour suivant.
- Mesures, origine puis rejeu :
  - longueur : 52 puis 55 mots en moyenne ;
  - tics : 13 puis 10,5 par passage ;
  - aucune phrase redite de part et d'autre.
- Lecture :
  - au tour 4, « Ja, per. » (transcription ratée) : l'origine continuait le récit, le rejeu demande ce que le
    joueur veut dire ;
  - au tour 2, le rejeu avance après le fusil (corps, valises, voiture) au lieu de redire la scène.

  Ce n'est qu'un appel, et le rejeu n'est pas une écoute.

### Limites

- Une seule réplique par tour : l'historique reste celui de l'appel d'origine, et le rejeu ne poursuit pas sa
  propre conversation.
- Chemin batch seulement : le texte en flux et ses coupes ne sont pas rejoués.
- Les réglages de jeu, le modèle et la fiche sont ceux d'aujourd'hui ; le rapport le dit.

## Lot 2 — scénarios fixes, mesures, juge

[Prompt de reprise](prompt_reprise_banc_conversation_lot_2.md).

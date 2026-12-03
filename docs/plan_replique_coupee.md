# Réplique coupée : ce que l'historique garde, phrase du joueur recollée (parole cohérente, lot 9)

3 décembre 2026. Suite du [lot 8](plan_parole_debut_appel_parite.md). Règles approuvées par Ulrich le 3 décembre
(« Oui, les deux »). Code seul : aucune migration, aucune Edge Function, aucun réglage, fiche ou prompt Notion,
aucun appel payant, aucune latence ajoutée. **Non écouté, non publié.**

## État avant le lot (revérifié)

- `proto1.parle-a-ava.com` servait `67582efc` (lot 8, `data-commit-sha` relu le 3 décembre ; déploiement Lovable
  `23f3314a`).
- Appel d'écoute sur sandbox-ulrich (session `94ffb1cf`, rapporté par Ulrich) : règle du lot 8 conforme d'après les
  reçus ; une réponse coupée après 4,4 s enregistrée « rien livré ».
- `summarize-session` appelait le modèle retiré `google/gemini-2.5-flash` ; redéployée seule par Lovable
  (`openai/gpt-5.6-luna`) et vérifiée par un appel réel (session `a123050a` : résumé écrit, aucune erreur).
  Redéploiement des autres fonctions qui importent `_shared/llmModels.ts` (`rewrite-query`, `rag-question-corpus`,
  `describe-video`, `transcribe-video`) : **non vérifié**.

Sortie non progressive : l'historique ne gardait rien d'une réplique coupée. Le personnage en recevait cependant le
texte entier dans sa note privée (« portion incertaine »), sans savoir qu'on l'avait entendu parler. La phrase du
joueur n'était recollée que si la coupure arrivait pendant la réflexion.

## Règle 1 : ce que le personnage garde

| Cas | Gardé |
|---|---|
| Des segments de la voix locale ont été joués en entier | Ils entrent dans le reçu comme texte livré (`heardSegments` → `heardPrefix`), donc dans l'historique |
| Rien d'entier, au moins 2 s de voix (avatar compris) | Aucune ligne d'historique ; la note privée donne la durée et dit que le début a été entendu, sans savoir jusqu'où |
| Moins de 2 s | La note dit que le joueur n'a pratiquement pas entendu |
| Durée inconnue (voix de secours Gradium) | Note inchangée |

Un segment n'est pas toujours une phrase : sans « texte du modèle en flux », une réponse courte part en un seul
morceau (jusqu'à 900 caractères, 320 avec Gradium), et c'est alors la deuxième ou la troisième ligne. La note ne
porte que sur les deux dernières répliques. Les avatars ne rapportent aucun segment entendu.

Corrigé au passage : la partie incertaine d'un reçu à préfixe (interruption douce) perdait son espace initial et
était effacée à la relecture (`normalizeDeliveries`). La durée d'un arrêt doux se mesure jusqu'au silence.

## Règle 2 : recoller la phrase du joueur

Condition : le joueur a coupé la réponse (`cutByPlayer` sur le reçu), aucun texte livré, moins de 2 s de voix.
Personnage, Game Master et recherche documentaire reçoivent alors la phrase précédente et la nouvelle en une seule
(`joinUnheardPlayerTurn`), plusieurs de suite si besoin. Le journal enregistré et l'écran gardent les deux prises de
parole et la réponse coupée. Durée inconnue, réponse en échec ou coupure par le code : rien n'est recollé. Si le
reçu n'est pas encore écrit quand la phrase suivante part, rien n'est recollé.

Le seuil de 2 s (celui du crescendo) et le texte de la note sont fixés dans le code.

## Non couvert

En texte en flux, une coupure pendant que le modèle écrit encore n'enregistre ni réplique ni reçu (lu dans le code,
non reproduit) : [lot suivant](prompt_reprise_parole_coherente_lot_10.md).

## Recette proposée (sandbox-ulrich, après publication)

1. Poser une question, couper Max après deux phrases, puis demander « tu disais ? » : il ne doit ni redire le début
   mot pour mot, ni tenir la fin pour dite.
2. Dire « Bonjour Max. Ici, c'est… », reprendre dès que la voix commence : Max doit répondre à la phrase entière.

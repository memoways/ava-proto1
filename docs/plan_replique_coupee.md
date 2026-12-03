# Réplique coupée : ce que l'historique garde, phrase du joueur recollée (parole cohérente, lot 9)

3 décembre 2026. Suite du [lot 8](plan_parole_debut_appel_parite.md). Règles approuvées par Ulrich le 3 décembre
(« Oui, les deux »). Code seul : aucune migration, aucune Edge Function, aucun réglage, fiche ou prompt Notion,
aucun appel payant, aucune latence ajoutée. **Non écouté.** Publié ensuite : `proto1.parle-a-ava.com` servait
`4d832266` (`data-commit-sha` relu le 3 décembre ; déploiement Lovable `a6727740`).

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

## Coupure pendant que le modèle écrit encore (lot 10)

3 décembre 2026, approuvé par Ulrich (« Oui, applique »). Texte en flux (voix seule ou avatar) : le tour sortait sur
l'échec de l'appel au modèle, sans réplique ni reçu, alors que Max avait parlé. Reproduit dans le navigateur avant
correction (`tests/e2e/prd4-happy-path.spec.ts`, « texte en flux : une réplique coupée… ») : deux phrases du joueur
à la suite dans le journal.

- À la coupure, si un segment est parti vers la voix : reçu immédiat, texte envoyé « incertain », durée audible,
  coupé par le joueur ou non. La réplique se place juste après la phrase du joueur, avant tout tour suivant.
- Voix silencieuse : le même reçu est complété (segments joués en entier = livrés). Si la conversation a continué,
  l'instantané de session est laissé au tour suivant ; le reçu est écrit à part.
- Les règles des lots 8 et 9 s'appliquent telles quelles. La fin écrite par le modèle et jamais envoyée reste privée.
- Inchangé : aucun segment envoyé ; reprise de parole pendant que Max « réfléchit » sans aucun son (phrases
  fusionnées). Voix progressive Gradium : chemin séparé, qui écrivait déjà un reçu.

Limites : les avatars ne rapportent aucun segment entendu (durée seule) ; la durée peut compter un silence si la voix
attendait le modèle ; en interruption douce elle reste inconnue jusqu'à la fin de la phrase ; le Game Master ne juge
pas un tour coupé pendant l'écriture. **Non couvert** : panne du modèle (sans coupure) après un début de voix, qui
n'enregistre rien (lu dans le code, non reproduit ; Ulrich ne l'a pas retenue ici) :
[lot suivant](prompt_reprise_parole_coherente_lot_11.md). **Non écouté, non publié.**

**Lot 11** : la panne après un début de voix laisse maintenant un reçu `failed` ; lot 10 publié (`bf7dd969`) et trois
coupures écoutées le 3 décembre (session `42d6f8b1`), toutes après la fin d'écriture du modèle : le chemin du lot 10
n'a pas été exercé en réel. [Lot 11](plan_recit_demande.md#panne-du-modèle-après-un-début-de-voix).

## Recette proposée (sandbox-ulrich, après publication)

1. Poser une question, couper Max après deux phrases, puis demander « tu disais ? » : il ne doit ni redire le début
   mot pour mot, ni tenir la fin pour dite.
2. Dire « Bonjour Max. Ici, c'est… », reprendre dès que la voix commence : Max doit répondre à la phrase entière.
3. (Lot 10, après publication) Poser une question qui appelle une réponse longue, couper Max dès la première phrase,
   puis « tu disais ? » : sa réplique coupée reste au journal, entre les deux questions, et il sait avoir parlé.

# Appel d'écoute après la recherche fusionnée (souvenirs et extraits, lot 8), constat

Date : 6 décembre 2026. Aucun code modifié (deux essais de correction abandonnés, § 3), aucune écriture Notion
hors tâche, aucune migration ni Edge Function, aucune production, aucune publication. Site relu à `f3cefcac`.
**Recette « film pas vu » non faite (pas de testeurs annoncés). Premier extrait parlé : non vérifié à l'oreille.**

## 1. Appel d'Ulrich

Session `176f605c-2d50-4820-9695-686a83a72294` (sandbox-ulrich, Max, 6 décembre 10 h 23, 9 tours, « Trace non
enregistrée » : `rag.fusion` illisible, la fusion n'est donc pas prouvée par ce journal).
Retour d'Ulrich : la mécanique des vidéos fonctionne, **environ la moitié des sélections ne correspond pas** (l'extrait de
l'effondrement de l'abri est passé après la question sur l'hôtel).

| Tour | Question | Vidéo jouée | Verdict |
|---|---|---|---|
| 2 | hôtel | extrait « Max découvre l'homme inconnu sous l'abri effondré » | faux : lien pris dans la dernière phrase de la réplique (« laissé sous l'abri ») |
| 3 | abri | cinématique « Max regarde le mort » | raté : l'extrait de l'abri, déjà montré au tour 2, est écarté |
| 4 | « C'est qui Peter » | extrait « Max attache l'homme inconnu » | faux : lien pris dans « celui que j'avais attaché » |
| 6 | « raconte plus » | cinématique « Devant la tombe, il neige » | plausible |
| 8 | « je devenais comme mon père » | extrait « Max tu devient comme ton père » | juste |
| 9 | adieu | cinématique « feu de cheminée » | juste |

Souvenirs envoyés au bon tour aux tours 2, 3, 4, 8 et 9 (hôtel J-2.05/J-2.09 ; abri J-3.16 en premier ; père J-3.03,
S-3.02). Tour 6 (relance) : souvenirs hors sujet (J-2.13, J-2.20). Recherche 544 à 967 ms (1760 ms au premier tour).
Défaut vu : au tour 8, Max reprend presque mot pour mot le tour 6.

## 2. Cause

`parseExtractSelection` accepte un mot concret commun avec la question **ou** la réplique ; Max cite souvent un autre lieu
en fin de réplique, et ce mot valide un extrait qui ne répond pas à la question.

## 3. Essais de correction (rejeu payant, accord d'Ulrich ; environ 0,03 $ les deux passages, estimé)

Corpus de rejeu : 16 cas + 3 cas de cet appel (`call-20261206-*`), 2 passages.
- **Règle en code** (« si le catalogue connaît un mot de la question et que l'extrait choisi ne l'a pas, refus ») :
  refuse aussi de bons extraits (protogyne, abri-1, attaque-1, lien par paraphrase) ; rappel 0,4. Abandonnée.
- **Règle dans le prompt seul** (« le sujet de l'extrait est celui de la question ») : rappel 0,6, hôtel du tour 2 → un
  autre extrait faux (« Emma attaque inconnu »), Peter du tour 4 → toujours l'extrait de l'abri. Abandonnée.
- Le rejeu est bruité (modèle non déterministe) ; l'extrait « hôtel » attendu n'est jamais choisi pour ta question du tour 2.

Pistes non essayées : (a) classer d'abord les candidats par la **question seule** (comme la fusion de recherche) et ne
soumettre au sélecteur que ceux-là ; (b) exiger que le `replyCue` cité vienne des deux premières phrases ou de la
question ; (c) ne pas consommer un extrait quand sa question n'est pas la sienne (annuler l'« déjà montré » d'un extrait
refusé après coup) ; (d) corpus plus large avant tout réglage.

## 4. Gardé

Les trois cas de l'appel sont ajoutés à `docs/eval/extraits_selection_corpus.json` (attendus indicatifs fixés par
l'agent : hôtel → « Max tue un protogyne à l'hôtel », abri → « Max découvre l'homme inconnu sous l'abri effondré »,
Peter → aucun). Réglages inchangés sur sandbox-ulrich (fusion, vivier 30, écart 1, 4 s).

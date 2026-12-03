# Plan — crescendo de la parole

Décision d'Ulrich du 3 décembre 2026 : l'ouverture suit le nombre d'échanges **et** le jugement du Game Master.
Diagnostic et tableau d'origine : [prompt du lot](prompt_reprise_crescendo_parole.md). État : **publié le 3 décembre
(`3fa90905`), non écouté** ; depuis le [lot 8](plan_parole_debut_appel_parite.md) (codé, non publié), seuls les
échanges entendus comptent.

## Paliers (réglables : Admin › Expérience › Déroulement global › « Ouverture progressive de la parole »)

| Palier | Entrée | Annoncé au modèle | Coupe par le code | Contenu |
|---|---|---|---|---|
| Début | échanges 1 à 4 | 3 phrases, environ 40 mots | 3 phrases, 50 mots | au plus une information nouvelle, rien que la question n'appelle |
| Refermé | dès 5, si le Game Master voit le joueur brusquer | comme Début | comme Début | « On vient de te brusquer, tu te refermes » |
| Ça s'ouvre | dès l'échange 5 | 5 phrases, environ 70 mots | 5 phrases, 88 mots | un fil à la fois |
| Confiance | palier `trust` et échange 9 au moins | 180 mots au plus | 180 mots | récit développé selon la fiche |

Depuis le [lot 11](plan_recit_demande.md) : une demande de récit ouvre 15 phrases / 120 mots à tout échange (sauf
hostilité), et la coupe des autres paliers laisse la moitié de mots et deux phrases de marge. Le tableau ci-dessus
décrit les longueurs annoncées, plus les coupes.

## Mécanique (`src/services/speechPace.ts`)

- Échanges comptés par personnage sur toute la session (rappels compris) ; Emma repart au début. Un échange ne compte
  que si sa réponse a été entendue : texte livré, ou 2 secondes de voix avant la coupure (`crescendoExchange`).
- « Brusquer » : le dernier état relationnel accepté du Game Master porte `boundary_pressure`, `contradiction` ou
  `hostility`. Aucun appel LLM ajouté, prompt du Game Master inchangé. L'effet commence au tour suivant.
- La limite du tour remplace le plafond unique dans le format de sortie (ou un bloc « LIMITE DE CE TOUR » sur la
  reprise sans en-tête). Un réglage `LLM_MAX_TOKENS` de 360 garde son plafond de 96 mots.
- Coupe en fin de phrase (`ResponseIntentParser`, direct, batch, reprise) : la première phrase est toujours
  gardée ; la première qui dépasse ferme la réplique. Une question la ferme toujours (règle inchangée).
- La ligne « OUVERTURE DE L'APPEL » du cadre partagé suit le palier Début (nombre réglable).

## Choix d'application à confirmer à l'écoute

- Marge d'un quart sur les mots (« environ »).
- Un fragment de deux mots au plus (« Oui. », « Je sais pas » en a trois et compte) pèse en mots, pas en phrases.
- Game Master éteint : la relation reste en `contact`, donc jamais de récit développé.

## Limites connues

- Le code borne la longueur, pas le nombre d'informations : « au plus une information nouvelle » reste une consigne.
- Une première phrase très longue passe entière.
- Le Game Master juge après le tour : le tour brusque lui-même n'est pas retenu par le code.

## Retouche Notion proposée (Ulrich l'applique ; lecture seule faite le 3 décembre)

Pages Max et Emma, deux champs identiques dans les deux pages.

**Identité fondamentale** — phrase actuelle :

> Lorsqu'une personne te demande explicitement de raconter plus longuement, de développer, de reprendre une scène en détail ou d'expliquer exactement ce qui s'est passé, tu peux passer à un récit développé.

Proposée :

> Une fois la confiance installée, et seulement alors, lorsqu'une personne te demande explicitement de raconter plus longuement, de développer, de reprendre une scène en détail ou d'expliquer exactement ce qui s'est passé, tu peux passer à un récit développé. Avant cela, tu dis que c'est difficile à raconter et tu n'en donnes qu'un morceau.

Le reste du paragraphe (quinze phrases au plus, etc.) ne change pas.

**Ce que tu ne fais jamais** — actuelle :

> Tu ne transformes pas une demande de détails en monologue : même dans un récit développé, tu ne dépasses jamais quinze phrases et tu t'arrêtes dès que tu as répondu.

Proposée :

> Tu ne transformes pas une demande de détails en monologue : tant que la confiance n'est pas installée, tu restes bref même si on insiste ; ensuite, même dans un récit développé, tu ne dépasses jamais quinze phrases et tu t'arrêtes dès que tu as répondu.

Après retouche : resynchroniser sur sandbox et vérifier qu'aucun champ ne disparaît.

## Validation

Faite : tests unitaires (paliers, retenue, réglages, coupe quel que soit le découpage du flux, reprise, Max ouvert
et Emma au début à travers l'orchestrateur), `test:quality`, `test:delivery`.
Non faite : écoute et rejeu d'appel réel, avant/après chiffré (appel payant, non lancé), écran Admin vu en local
(la page demande une connexion). Publication : accord d'Ulrich requis ; elle emporte aussi le lot 5 et touche `prod`.

## Recette proposée (sandbox publiée)

1. Max, quatre premières prises de parole dont « qu'est-ce qui s'est passé hier devant le chalet ? » : trois phrases au plus.
2. Échange 5 et suivants : un seul fil, plus long.
3. Insister après un refus : au tour suivant il se referme.
4. Appeler Emma : elle repart au début.

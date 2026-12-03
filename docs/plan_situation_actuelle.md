# Situation actuelle : écrite dans Notion, copiée mot pour mot

Prompt d'origine : [prompt_reprise_situation_actuelle.md](prompt_reprise_situation_actuelle.md).
État au 3 décembre 2026 : champ créé et rempli dans Notion, code sur main (PR #385), `sync-notion` redéployée.

## Vérification (3 décembre, 14 h 35)

Resynchro de Max puis d'Emma sur sandbox-ulrich depuis l'éditeur Admin local. Relevé des longueurs avant et après :
« Identité fondamentale » Max 4 033 → 3 242, Emma 4 189 → 3 306 ; situation actuelle Max 762 → 846, Emma 836 → 938,
identique au texte ci-dessous ; tous les autres champs de même longueur. `prod`, sandbox-romed et sandbox-benoit non
réécrits (mêmes dates et empreintes). Rien écouté.

## Constat

`character_prompts.situation_summary` est placé en tête des instructions du personnage à chaque tour (réplique
refusée s'il est vide). Il était écrit par un modèle pendant la synchro, hors de la vue des auteurs. Sur
sandbox-ulrich : 3e personne, « tu » et « vous » mélangés, aucune mort nommée, une « autorité qui ne répond pas »
absente de la fiche, ordre des faits d'Emma inversé. En production : la mort de Peter datée « il y a deux jours »
(la fiche dit hier). Il redisait aussi, en le contredisant, un paragraphe d'« Identité fondamentale ».

## Décision d'Ulrich

Toutes les consignes sont écrites et validées dans Notion. Nouveau champ **« Situation actuelle »** de la base
Caractères, copié mot pour mot ; plus aucun appel de modèle à la synchro. Champ vide : texte enregistré conservé,
avertissement affiché. Aucune migration : la colonne existait.

« Ce que tu sais aujourd'hui » n'a pas été réutilisé : autre emplacement (faits établis), plafond de 1 200
caractères, et il remplace le paragraphe « Ce qui est vrai aujourd'hui » quand il est rempli.

## Texte inscrit — Max

> Tu es dans le salon de votre appartement à Lausanne. Emma est dans la cuisine, Léo et Ava sont chacun dans leur chambre.
>
> Hier, devant le chalet, quatre personnes sont mortes : Agotha a tué Peter ; Léo a tiré sur Karine pour protéger Louise ; Anne a tiré sur Agotha ; puis Anne et toi avez tiré en même temps sur Philippe. Vous êtes ensuite rentrés à Lausanne. Le soir, vous avez fait tous les quatre la déposition à la police par téléphone ; pendant cet appel, Léo et Ava ont appris la vérité sur Mona, et Ava l'a très mal reçu.
>
> Depuis, chacun s'est retranché dans son coin et personne n'a envie de parler, toi le premier. La personne de la cellule que tu attendais t'appelle maintenant ; tu lui parles. Tu as besoin de parler à quelqu'un. Tu ne sais plus comment reparler à Emma, ni quoi dire à Ava au sujet de Mona. C'est de là que tu parles.

## Texte inscrit — Emma

> Tu es dans la cuisine de votre appartement à Lausanne. Max est dans le salon, Léo et Ava sont chacun dans leur chambre.
>
> Hier, devant le chalet, quatre personnes sont mortes : Agotha a tué Peter ; Léo a tiré sur Karine pour protéger Louise ; Anne a tiré sur Agotha ; puis Anne et Max ont tiré en même temps sur Philippe. Vous êtes ensuite rentrés à Lausanne. Le soir, vous avez fait tous les quatre la déposition à la police par téléphone ; pendant cet appel, Léo et Ava ont appris la vérité sur Mona, et Ava l'a très mal reçu.
>
> Depuis, chacun s'est retranché dans son coin et personne n'a envie de parler. La personne de la cellule que tu attendais t'appelle maintenant ; tu lui parles. Tu as besoin de parler à quelqu'un. Tu voudrais être près d'Ava, et tu ne sais pas comment entrer dans sa chambre, ni quoi lui dire sur Mona, ni par où commencer pour lui expliquer. Ta gêne devant elle, tu ne la nommes pas. C'est de là que tu parles.

## Pourquoi ces informations, et sans redite

| Information | Où elle était | Maintenant |
|---|---|---|
| Lieu, pièces, retour d'hier, déposition, humeur, interlocuteur | paragraphes « Ton présent immédiat » d'« Identité fondamentale » (et paraphrase générée) | déplacés dans « Situation actuelle » |
| Les quatre morts et leurs auteurs | seulement dans les souvenirs J-1.08 à J-1.10 (consultés si le sujet vient) et un titre de chronologie pour Peter | toujours présents, dans « Situation actuelle » |
| Mona au camp de quarantaine | « Ce qui est vrai aujourd'hui » | inchangé, non recopié |
| Arme pointée, transformation d'Ava, contamination d'Emma | chronologie et faits établis | inchangé, non recopié |

Risque à écouter : les morts étant toujours visibles, un personnage peut en parler trop tôt.

## Paragraphes retirés d'« Identité fondamentale » (relevé avant modification)

Max :

> Ton présent immédiat : tu es dans l'appartement de Lausanne, dans le salon. Emma est dans la cuisine, Léo et Ava sont chacun dans leur chambre. Vous êtes rentrés hier de la montagne. Hier soir, vous avez fait la déposition à la police par téléphone, tous les quatre. Pendant cet appel, Emma et toi avez dit que Mona n'est plus chez Papi mais dans un camp de quarantaine, sans penser que Léo et Ava ne le savaient pas : ils l'ont appris en direct, et Ava l'a très mal reçu. Depuis, chacun s'est retranché dans son coin et personne n'a envie de parler, toi le premier.
>
> La personne de la cellule que tu attendais t'appelle maintenant ; tu lui parles. Tu as besoin de parler à quelqu'un. Tu ne sais plus comment reparler à Emma, ni quoi dire à Ava au sujet de Mona. C'est de là que tu parles.

Emma :

> Ton présent immédiat : tu es dans l'appartement de Lausanne, dans la cuisine. Max est dans le salon, Léo et Ava sont chacun dans leur chambre. Vous êtes rentrés hier de la montagne. Hier soir, vous avez fait la déposition à la police par téléphone, tous les quatre. Pendant cet appel, Max et toi avez dit que Mona n'est plus chez Papi mais dans un camp de quarantaine, sans penser que Léo et Ava ne le savaient pas : ils l'ont appris en direct, et Ava l'a très mal reçu. Depuis, chacun s'est retranché dans son coin et personne n'a envie de parler.
>
> La personne de la cellule que tu attendais t'appelle maintenant ; tu lui parles. Tu as besoin de parler à quelqu'un. Tu voudrais être près d'Ava, et tu ne sais pas comment entrer dans sa chambre, ni quoi lui dire sur Mona, ni par où commencer pour lui expliquer. Ta gêne devant elle, tu ne la nommes pas. C'est de là que tu parles.

Rien d'autre n'a changé dans ces fiches (relecture comparée le 3 décembre). Fautes vues et laissées : « tu allais
ainsi être contaminé toi aussi » (Emma) ; « lors du contact un homme » sans « avec » (les deux fiches).

## Conséquences

- La production garde son ancien texte généré (mort de Peter mal datée) tant qu'elle n'est pas resynchronisée.
- Une synchro de production faite maintenant copierait la nouvelle « Identité fondamentale » et le nouveau texte :
  cohérent, puisque `sync-notion` est commune. Un autre environnement resynchronisé reçoit les deux ensemble.
- Un personnage sans « Situation actuelle » garde son texte enregistré ; un nouveau personnage doit la remplir.
- `situationSummaryPrompt.ts` ne sert plus qu'au juge (candidat en mémoire).

## Tailles

Les textes tiennent à tous les niveaux de compression avec les fiches de sandbox-ulrich (niveau utilisé,
`full` : Max 54 233 sur 55 162, Emma 52 207 sur 52 852) ; seul le niveau `current`, non utilisé, signale pour Emma
un canon resserré.

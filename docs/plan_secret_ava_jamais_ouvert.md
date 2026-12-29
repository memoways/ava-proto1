# Le secret d'Ava ne s'ouvre jamais (29 décembre 2026)

Demande d'Ulrich, avant d'ouvrir Ava et Léo aux joueurs. Ava et Léo restent non jouables.

## Le problème

Chaque puce de « Sujets sensibles » est un sujet que la confiance peut ouvrir. La fiche d'Ava dit que son secret et son corps
« restent fermés », mais le moteur de relation ne le savait pas : en confiance, il disait « tu peux répondre ». Un sujet n'est reconnu
que par les mots de son titre ; « Est-ce qu'il t'a touchée ? » n'en déclenchait donc aucun.

## Ce qui change (Ava seulement)

- Trois sujets ne s'ouvrent jamais, à aucun palier : l'homme et la barre de céréales, « Exprès ou pas », la caméra. Ava dit seulement ce que
  sa fiche autorise. Une ouverture proposée par le Game Master est ignorée ; le reste de sa proposition (palier, mémoire) est gardé.
- Une règle est rappelée à chaque réplique, même si la question ne nomme aucun sujet : le secret et le corps restent fermés.
- Le Game Master reçoit la même règle et ne doit pas pousser vers un aveu ou un indice.
- « Être devenue un garçon » reste ouvert : elle le dit comme un fait. Son corps est couvert par la règle.

Code : `NEVER_OPENED` dans `src/services/relationshipEngine.ts`. Un sujet est reconnu par un mot de son titre (homme, inconnu, céréales, exprès,
secret, caméra, corps). Si Romed change ces titres, la règle générale tient toujours ; le verrou du sujet demande un de ces mots.

Max, Emma et Léo : mêmes demandes qu'avant. Aucune fiche, base ni consigne publiée modifiée.

**Limite** : c'est une consigne donnée au modèle, pas un filtre sur ses phrases. À vérifier par de vrais appels quand Ava sera jouable.

## Contexte du Game Master : publié dans les quatre sandbox, pas en production

**Accord d'Ulrich le 29 décembre 2026 : « Toutes les sandbox »**, sans la production. Publié à 10 h 29 (heure suisse) : sandbox-benoit v24, sandbox-julien v25,
sandbox-romed v26, sandbox-ulrich v27. Vérifié : seule la phrase change ; les anciennes versions sont archivées et peuvent être reprises ; la
production (v20) est inchangée. Une partie déjà commencée garde l'ancienne version. Le texte de départ du code a changé aussi.

Source avant ce changement : `experience_orchestration_versions.config.editor.projectContext`, version publiée de chaque environnement (production v20,
sandbox-ulrich v16, sandbox-romed v21, sandbox-benoit v22, sandbox-julien v23), même texte partout ; valeur de départ `DEFAULT_PROJECT_CONTEXT`.
Se modifie dans l'admin : Game Master › « Présentation du projet au Game Master ». Seule la première phrase change.

**Avant** : « Où est Ava ? » est une expérience narrative vocale : le joueur appelle, à distance, des proches d'Ava, disparue.

**Après** : « Où est Ava ? » est une expérience narrative vocale : le joueur appelle, à distance, un membre de la famille Munz : Max, Emma, ou
leurs enfants Ava et Léo. Ava s'est perdue hier dans la forêt ; elle a été retrouvée et toute la famille est rentrée chez elle, sauf Mona, l'aînée.

Ce texte vaut aussi pour Max et Emma, donc il peut changer leurs orientations : à écouter dans de vrais appels avant la production.

## Reste

- Un appel avec Max et un avec Emma dans une sandbox, puis l'accord d'Ulrich pour la production.
- Raccrochage : attend la réponse de Romed ([page](https://app.notion.com/p/44562322e5958157a8bdd5e2f7e5727a)).
- Vrais appels avec Ava : question directe, puis beaucoup de gentillesse.

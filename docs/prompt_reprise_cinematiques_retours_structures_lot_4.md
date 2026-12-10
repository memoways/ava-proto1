# Prompt de reprise : lot 4, retours structurés, notation après coup et carnet de production

À coller dans un nouveau chat ouvert sur le dépôt Ava Proto 1.

**Ce qu'il fait** : dans l'admin, on peut noter et commenter après coup une session déjà jouée. Les notes et les
commentaires dictés sont rangés en fiches claires (ce qui marche, ce qui ne marche pas, à refaire, scène manquante).
Deux listes en sortent : les cinématiques **à refaire** et les cinématiques **à produire**. Elles s'exportent pour Romed.
**Pourquoi** et **enjeu** : les lots 2 et 3 collectent des notes et des phrases dictées, mais en vrac, tour par tour.
Sans ce lot, il faut relire chaque session pour savoir quoi produire. Ton appel du 10 décembre l'a montré : « il en
manquait ». Ce lot transforme ces remarques en liste de travail.
**Quand** : après quelques appels en mode test avec des commentaires (lot 3), pour avoir de vraies lignes à ranger.
Pas avant : sans commentaires, les listes seraient vides.
**Avant de le lancer** : faire un ou deux appels en sandbox-ulrich, mode test allumé, et dicter quelques commentaires
(« Il en manquait une ici », « Cette cinématique »).
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

```
Lis docs/plan_cinematiques_justesse_notation.md (lot 4), puis réalise ce lot, et seulement ce lot : notation et
commentaire après coup dans Admin › Décisions vidéo, onglet « Retours cinématiques », structuration des commentaires
par LLM (brouillon validé par un humain), listes « à refaire » et « à produire », export pour Romed.

État au 10 décembre 2026 : main contient le lot 3 (bouton « Commentaire » à chaque tour en mode test ; le personnage
n'est pas arrêté, seul le micro de conversation est coupé ; dictée à la fin de la réplique ; src/services/cinematicComment.ts,
src/components/CinematicCommentPanel.tsx ; lignes cinematic_feedback kind comment ou missed, source live,
structured.kind this_cinematic | missed_here | off_topic, interrupted_by si raccroché). Admin › Décisions vidéo affiche
déjà notes et commentaires en lecture seule (videoDecisionLog.ts, attachLiveComments). Avant de coder : compter les
lignes par kind et source (select kind, source, count(*) from cinematic_feedback group by 1,2) par le MCP Lovable ;
s'il n'y a aucun commentaire réel, le dire et demander à Ulrich s'il veut continuer sur des données d'essai.

Périmètre :
1. Vue « Par session » : note 0-5 et commentaire après coup sur chaque cinématique jouée, « il en fallait une ici »
   sur un tour sans vidéo ; lignes source 'admin' (la politique « Named members full access » le permet déjà ;
   vérifier par pg_policies, aucune migration sans nécessité démontrée) ; filtre « non notées ».
2. Onglet « Retours cinématiques » : chaque note et commentaire avec son contexte (phrases du joueur et du personnage,
   vidéo, position, session, environnement).
3. Structuration par LLM via proxy-llm, coût estimé affiché avant, brouillon modifiable validé par un humain, rangé
   dans structured (type : bien / à améliorer / à refaire / hors sujet ici / manquante ; ce qui marche, ce qui ne
   marche pas, à changer : prompt de génération, jeu, cadrage, durée, son ; pour une manquante : scène, personnages,
   lieu, moment du film, émotion, phrase du dialogue qui l'appelle). Jamais de structuration automatique sans
   validation. Une ligne n'est jamais modifiée en place : la version validée est une nouvelle ligne source 'admin'
   qui renvoie à l'originale (structured.source_id), sauf si une migration additive s'impose.
4. Deux listes : par cinématique (note moyenne, nombre de 0, demandes regroupées → « à refaire ») ; cinématiques à
   produire (scènes manquantes regroupées quand elles se ressemblent, avec leurs occurrences).
5. Export Markdown et CSV. Envoi vers Notion (« Vidéos AVA » ou la tâche « Intégrer les 50 cinématiques AVA »)
   seulement sur accord explicite d'Ulrich, dans une étape séparée ; jamais de modification des fiches vidéo.

Dépôt : checkout canonique ~/CodeProjects/memoways/ava-proto1, remote https://github.com/memoways/ava-proto1,
branche de lot depuis origin/main à jour. Avant de coder : data-commit-sha publié, git status, branches et PR
ouvertes, tâche Notion https://app.notion.com/p/43262322e5958121bbaac7df7ccc088f. Données en lecture par le MCP
Lovable Ava 1265958d-b74e-40f2-917d-182fe05163fc ; Notion Gamilab (get-self 7e1a9a09-09cb-4deb-a306-83a29b831bc2).

Limites : sélection des cinématiques inchangée (lots 5 à 7) ; Base Caractères et Vidéos AVA en lecture seule ;
aucun réglage admin ni production modifié ; aucune migration sauf nécessité démontrée (alors une seule, additive,
collée dans le chat Lovable) ; rien vers le personnage, le Game Master ou conversation_log ; appel LLM seulement sur
action d'un admin, coût affiché avant.

Validations : tests unitaires (regroupement des manquantes, moyennes et nombre de 0, brouillon jamais enregistré sans
validation, ligne d'origine jamais modifiée, export) ; npm run test:quality, test:delivery, test:e2e:prepush ; un
essai dans l'admin sur les vraies lignes de sandbox-ulrich.

Livraison : commit, push, PR, CI verte sur le HEAD exact, fusion par
node .github/scripts/ship-pr.mjs --pr NUMERO --head SHA_COMPLET --merge (via github-delivery-exec), sans demander.
Mettre à jour CHANGELOG.md, docs/etat_courant.md, le plan, AGENTS.md (invariant) et la tâche Notion (case du lot 4,
reçu daté).

À la clôture : un lot puis stop, avec le prompt de reprise du lot 5 (banc de rejeu cinématiques) écrit dans docs/ et
précédé de son explication en langage simple (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment).
```

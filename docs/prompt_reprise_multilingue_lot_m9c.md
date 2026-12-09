# Prompt de reprise — Multilingue, lot M9c « Allemand à l'écoute : réglages et naturel d'Emma »

À coller dans un nouveau chat, **après** l'écoute d'Ulrich (sandbox-ulrich, `?lang=de`). Ce prompt ne lance rien tant
qu'Ulrich ne le demande pas.

**Ce qu'il fait** : règle les voix et l'écoute allemandes selon ce qu'Ulrich a entendu, corrige le défaut de registre
« Start und deine Rolle », et cherche pourquoi Emma sonne « traduite » en allemand (10 % de réponses jugées natives,
contre 80 % pour Max).
**Pourquoi / enjeu** : les testeurs allemands entendraient une Emma raide et une voix ou une reconnaissance non
vérifiées ; sans ce lot, le retour des testeurs porterait sur des défauts déjà connus.
**Quand** : après l'écoute d'Ulrich, avant d'envoyer le message aux testeurs allemands.
**Avant de le lancer** : écouter un appel de 2 minutes avec Max et un avec Emma en allemand, puis dire en deux phrases
ce qui gêne (accent, mots mal compris, ton).
**Comment** : coller le bloc ci-dessous dans un nouveau chat.

---

Ava — lot « Multilingue M9c : allemand à l'écoute » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), en français. Lire CLAUDE.md, AGENTS.md,
docs/etat_courant.md, git status, les six derniers commits de main, le début du CHANGELOG, puis
docs/plan_multilingue_ava.md (« Exécution lot M9b »), docs/inventaire_services_allemands_m9b.md et
docs/eval/langue_de_20261209.md.

## État vérifié le 9 décembre 2026 (à revérifier)

- Parcours allemand complet joué par E2E simulé (M9b) : tout en allemand, « du » au parcours, « Sie » au questionnaire à
  la voix et à sa relecture, STT `language=de`, TTS `de`. Français et anglais inchangés.
- Services allemands vides dans les cinq environnements (hérite de tout). Allemand « Sandbox » partout, production comprise.
- Essai simulé `native_language` en allemand (sandbox-ulrich, 0,15 $) : Max 80 % natif, **Emma 10 %** (calques, prétérit
  écrit, tournures raides) ; aucune réponse en français. Défaut de texte noté : `voiceQuestionnaire.dimension.start_role`
  = « Start und deine Rolle » (« Sie » attendu).
- Ulrich a écouté (verdict à lui demander s'il n'est pas dans le message) : accent, mots mal compris, ton.

## Objectif

1. Selon l'écoute, proposer puis (accord d'Ulrich) saisir : voix DE de Max et Emma, fournisseur STT allemand,
   dictionnaire (Léo, Protogyne, Agotha), via Expérience › Langues › Services par langue. Rien sans accord.
2. Diagnostiquer l'écart Emma / Max : fiche, consigne de langue (contrat M4), exemples de la réponse ; proposer une
   correction sans toucher à la Base Caractères Notion (lecture seule, interdiction formelle) ; rejouer
   `npm run eval:language -- --file scripts/eval-judge/languageCorpus.de.json` après changement (coût annoncé avant, plafond 0,50 $).
3. Corriger `voiceQuestionnaire.dimension.start_role` (texte validé : modification seulement avec accord d'Ulrich).

## Limites

Français et anglais inchangés ; aucun changement de statut de langue ni publication production sans accord ; toute
dépense annoncée avant ; aucune migration, Edge Function ni réglage sans accord ; Base Caractères Notion en lecture
seule ; Notion limité à la tâche M ; un seul agent actif ; pas d'accès au Trousseau ; aucun appel réel avec avatar sans accord.

## Validations et livraison

npm run test:quality, npm run test:delivery, npm run test:e2e:prepush ; branche du lot depuis main à jour, PR, CI verte
sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node .github/scripts/ship-pr.mjs --pr N
--head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de main. État courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise du
lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

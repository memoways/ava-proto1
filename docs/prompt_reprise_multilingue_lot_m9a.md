# Prompt de reprise — Multilingue, lot M9a « Allemand prêt pour les testeurs »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : Ulrich confirme deux points en tête du prompt (lignes « Décisions ») : tout l'allemand
généré peut être validé en bloc comme l'anglais (oui / non) ; tutoiement « du » ou vouvoiement « Sie » pour le
bénévole et les personnages.

---

Ava — lot « Multilingue M9a : allemand prêt pour les testeurs » (un seul lot, puis stop).

Décisions d'Ulrich : validation en bloc de l'allemand = … ; registre allemand = « du » / « Sie » …
Sans ces deux réponses : faire la partie code (point 1), ne générer ni valider aucun texte, reposer la question.

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (« Exécution lot M5 »,
« Exécution lot M10c ») et src/services/lexicon/ (en.ts, en.corpus.test.ts).

## État à la clôture de M10c (9 décembre 2026) — à revérifier

- M10c sur main (SHA final dans le compte rendu et la tâche Notion M). Relire `data-commit-sha` sur
  https://ava-proto1.lovable.app avant toute affirmation de publication.
- Anglais : 574 textes validés (écrans 323, répliques 23, questions 12 sur sandbox-ulrich et 6 ailleurs, textes
  vidéo 216), relus dans les cinq environnements ; anglais « Publique » en production, « Sandbox » ailleurs.
- Allemand : « Sandbox » en production et dans les sandboxes (relire) ; aucune traduction validée connue ; le moteur
  applique les **règles françaises** en allemand (`getLexicon` : pas de `de`), donc demandes de récit, au revoir,
  identité, découpe de phrases et questions sans extrait ne sont pas reconnus en allemand.
- Outils prêts : Expérience › Langues › « Porte de publication et validation » : « Brouillons des textes manquants »
  (coût estimé confirmé) puis « Tout valider », par langue.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif

1. **Règles du moteur en allemand** : `src/services/lexicon/de.ts` sur le modèle de `en.ts`, avec son corpus de
   tests (`de.corpus.test.ts`) ; registre selon la décision ; français et anglais inchangés (tests existants verts
   sans modification).
2. **Textes allemands** (seulement si la validation en bloc est confirmée) : depuis la session admin locale
   (sandbox-ulrich), « Brouillons des textes manquants » en allemand (annoncer le coût estimé avant), puis
   « Tout valider » ; relire le bilan dans les cinq environnements (questions différentes selon l'environnement).
3. Dire ce qui bloque encore des testeurs allemands dans les sandboxes (voix DE, STT, teaser), sans le régler.

## Limites

Français et anglais inchangés ; aucun changement de statut de langue ni publication production sans accord explicite
d'Ulrich ; toute dépense annoncée avant ; aucune migration, Edge Function, base Notion ou réglage sans accord ; Base
Caractères Notion en lecture seule (interdiction formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas
d'accès au Trousseau.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

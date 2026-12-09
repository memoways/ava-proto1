# Prompt de reprise — Multilingue, lot M10b « Porte de publication tenue dans le temps »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien d'obligatoire. Indépendant de la relecture des traductions et du choix des voix EN,
qui restent des actions d'Ulrich.

---

Ava — lot « Multilingue M10b : porte de publication tenue dans le temps » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (« Exécution lot M10 »,
« Exécution lot M3c ») et docs/inventaire_ouverture_anglaise_m10.md.

## État à la clôture de M10 (9 décembre 2026) — à revérifier

- M10 sur main (SHA final dans le compte rendu du lot et la tâche Notion M). Site publié sur `5035af90` (M6b) :
  relire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation de publication.
- Anglais « Publique » en production (`ava_locale_settings`, décision M3c), « Sandbox » dans les quatre sandboxes.
- La porte `publicationCheck` (`src/services/locale/review.ts`) ne joue qu'au changement de statut et ne regarde que
  les écrans. Au 9 décembre elle refuserait l'anglais : 97 textes `voiceQuestionnaire.*` / `voiceReview.*` en
  brouillon (affichés en français en production) ; 12 questions et 1 réplique de Max en brouillon ; 0 texte vidéo.
- Admin › Alertes ventilé par langue (`src/services/alertsByLocale.ts`). PR ouvertes à préserver : relire la liste
  (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) : https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif

1. **Écart signalé** : dans Expérience › Langues, une langue « Publique » d'un environnement dont la porte
   échouerait aujourd'hui est signalée clairement (avertissement, nombre et liste des textes en cause), sans rien
   changer automatiquement au statut.
2. **Porte complète en lecture** : un bilan par portée (écrans, répliques scriptées, questions du questionnaire,
   textes vidéo) — validés, brouillons, périmés, manquants — calculé depuis le catalogue et `translations_global`,
   qui remplace le relevé manuel de l'inventaire M10. Décider avec Ulrich, dans le plan, quelles portées bloquent
   le passage en « Publique » (aujourd'hui : écrans seuls) ; ne coder un blocage élargi qu'après sa réponse.
3. **Alerte** : la même incohérence visible dans Admin › Alertes pour l'environnement actif.

## Limites

Français inchangé ; aucune traduction écrite ni validée par l'agent ; aucun changement de statut de langue, ni
passage en « Publique », ni publication production sans accord explicite d'Ulrich ; aucune migration, Edge Function,
base Notion ou réglage sans accord ; Base Caractères Notion en lecture seule (interdiction formelle) ; Notion limité à
la tâche M ; toute dépense annoncée avant ; un seul agent actif ; pas d'accès au Trousseau.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

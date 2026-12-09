# Prompt de reprise — Multilingue, lot M10c « Porte élargie selon la décision d'Ulrich »

> **Remplacé le 9 décembre 2026** : Ulrich a choisi de tout valider ; le lot M10c réalisé (anglais prêt pour les
> testeurs) est décrit dans le plan. Ne pas lancer ce prompt ; suite : [M9a](prompt_reprise_multilingue_lot_m9a.md).

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : Ulrich répond à la question « quelles portées refusent « Publique » ? »
((a) écrans seuls, (b) + questions, (c) + questions + répliques, (d) les quatre, textes vidéo compris), et colle
sa réponse en tête du prompt. Sans réponse, ne rien coder : reposer la question et s'arrêter.

---

Ava — lot « Multilingue M10c : porte élargie selon la décision d'Ulrich » (un seul lot, puis stop).

Réponse d'Ulrich (à remplir) : portées bloquantes = …

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (« Exécution lot M10b »).

## État à la clôture de M10b (9 décembre 2026) — à revérifier

- M10b sur main (SHA final dans le compte rendu du lot et la tâche Notion M). Relire `data-commit-sha` sur
  https://ava-proto1.lovable.app avant toute affirmation de publication.
- Bilan par portée : `src/services/locale/publicationGate.ts` (`publicationGateReport`, `publicGateGaps`,
  `BLOCKING_GATE_SCOPES = ["ui"]`), sources `src/services/publicationGateSources.ts`, panneau
  `src/components/admin/PublicationGatePanel.tsx`, avertissement dans Expérience › Langues et Admin › Alertes.
- Le refus au changement de statut (`LocalesTab.tsx`) passe encore par `publicationCheck` (écrans seuls).
- Anglais « Publique » en production, « Sandbox » ailleurs. Lu le 9 décembre (anglais) : écrans 97 brouillons sur
  323 ; répliques 1 brouillon et 1 manquante sur 23 ; 12 questions en brouillon ; 216 textes vidéo manquants.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif

1. `BLOCKING_GATE_SCOPES` selon la réponse d'Ulrich ; le refus du passage en « Publique » dans Expérience › Langues
   utilise le bilan complet (`publicationGateReport(...).ok`) : message qui nomme chaque portée en cause, une portée
   illisible refuse aussi (« impossible de conclure »).
2. Les textes affichés et tests suivent : « Seuls les écrans bloquent » devient la liste décidée ; Admin › Alertes
   signale l'écart pour toutes les portées bloquantes.
3. Aucune langue déjà « Publique » n'est repassée automatiquement : l'avertissement suffit ; changer le statut de
   l'anglais en production reste une action d'Ulrich.

## Limites

Français inchangé ; aucune traduction écrite ni validée par l'agent ; aucun changement de statut de langue ni
publication production sans accord explicite d'Ulrich ; aucune migration, Edge Function, base Notion ou réglage sans
accord ; Base Caractères Notion en lecture seule (interdiction formelle) ; Notion limité à la tâche M ; toute
dépense annoncée avant ; un seul agent actif ; pas d'accès au Trousseau.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

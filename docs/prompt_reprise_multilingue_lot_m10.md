# Prompt de reprise — Multilingue, lot M10 « Ouverture anglaise (préparation technique) »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien d'obligatoire pour la partie technique. Le passage de l'anglais en « Publique » attend
les traductions validées (Ulrich ou relecteur natif), le choix des voix EN (TTS M2 et avatars M7) et la recette native ;
la publication en production reste une autorisation distincte.

---

Ava — lot « Multilingue M10 : ouverture anglaise, préparation technique » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (sections 4, 6,
« Exécution lot M7 », « Feuille de route jusqu'à la fin de l'anglais »).

## État à la clôture de M7 (9 décembre 2026) — à revérifier

- M1 à M8b et M7 sur main (SHA final de M7 dans le compte rendu du lot et la tâche Notion M). Garde anti-`"fr"` sans
  exception : tout code de langue passe par `src/services/locale/`.
- Avatars par langue (M7) : bloc `avatar` de `ava_locale_services`, **vide** dans tous les environnements à la
  livraison ; repli vocal documenté ; panneau « Synchro labiale par langue (Anam) ». Aucune voix EN/DE choisie.
- Textes : catalogue, phrases scriptées, questionnaire et textes vidéo traduisibles ; **aucune traduction écrite ni
  validée par un agent** ; le nombre de textes EN validés est à relire dans Expérience › Langues (volet Traductions).
- Sous-titres Gumlet (M6b) : aucun extrait n'a de piste ; M6c (génération et envoi) proposé, non accordé.
- Site publié : lire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation de publication
  (`2e0f64eb`, M8b, au début de M7).
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M10, partie technique)

1. **Inventaire de l'ouverture anglaise** : une page `docs/` qui liste, depuis le code et les réglages lus (lecture
   seule), ce qui manque pour passer l'anglais en « Publique » : textes non validés ou périmés par portée, voix EN
   (TTS par personnage, avatar), sous-titres, questionnaire, contrôle de publication existant. Rien n'est saisi.
2. **E2E par langue** : un parcours anglais complet (accueil → appel → fin → questionnaire) en sandbox de test, avec
   les services simulés comme les E2E actuels ; le parcours français reste la référence inchangée.
3. **Supervision par langue** : alertes et pannes fournisseur (Admin › Alertes) filtrables ou ventilées par langue de
   session, à partir des champs `locale` déjà enregistrés.
4. **Juge par langue** : vérifier que le critère `native_language` (M4) est lisible par langue dans les rapports ; le
   compléter si besoin sans lancer de campagne (toute dépense LLM annoncée et accordée avant).

## Limites

Français inchangé ; aucune traduction écrite ni validée par l'agent ; aucun passage en « Publique » ni publication
production sans accord explicite d'Ulrich ; toute dépense (LLM, minutes d'avatar, juge) annoncée avant ; aucune
migration, Edge Function, base Notion ou réglage sans accord ; Base Caractères Notion en lecture seule (interdiction
formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas d'accès au Trousseau. Recette native EN (relecteur,
écoute, synchro labiale) : humaine, non simulée.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

# Prompt de reprise — Multilingue, lot M7 « Avatars par langue »

À coller dans un nouveau chat. Ce prompt ne lance rien tant qu'Ulrich ne le demande pas.

**Avant de le lancer** : rien d'obligatoire. Les réglages réels par langue (fournisseur, voix Anam/HeyGen/Tavus en
anglais et allemand) seront proposés par l'agent puis décidés par Ulrich. Le lot M6c (sous-titres générés et envoyés à
Gumlet) reste disponible à part, sur accord.

---

Ava — lot « Multilingue M7 : avatars par langue » (un seul lot, puis stop).

Dépôt : /Users/ulrich/CodeProjects/memoways/ava-proto1 (checkout canonique), remote
https://github.com/memoways/ava-proto1, en français. Lire CLAUDE.md, AGENTS.md, docs/etat_courant.md, git status,
les six derniers commits de main, le début du CHANGELOG, puis docs/plan_multilingue_ava.md (sections 3.4, 4,
« Exécution lot M6b »).

## État à la clôture de M6b (9 décembre 2026) — à revérifier

- M6b livré : le lecteur affiche la piste de sous-titres Gumlet de la langue de session (aucune en français) ; teaser
  par langue (`src/services/locale/teaser.ts`), seule la version française existe. Aucune vidéo n'a encore de piste.
- Restent hors du module langue (garde `src/services/locale/noHardcodedLocale.test.ts`) : les deux fichiers avatars,
  `src/services/streamingAvatar/settings.ts` et `supabase/functions/_shared/streamingAvatarRequest.ts`, à traiter par M7.
- Voix par langue (M2, `ava_locale_services`) : STT et TTS par personnage × langue. Avatars : réglages par appareil,
  sans langue ; mesures `avatar_av_sync` existantes.
- Site publié : lire `data-commit-sha` sur https://ava-proto1.lovable.app avant toute affirmation de publication.
- PR ouvertes à préserver : relire la liste (#24, #235, #263 au 9 décembre). Tâche Notion M (Gamilab) :
  https://app.notion.com/p/521102f199d34abdade41f1b84cd97ac

## Objectif (M7)

1. Fournisseur et réglages d'avatar par langue (repli sur le réglage actuel), lus via `src/services/locale/` ; retirer
   les deux exceptions de la garde anti-`"fr"`.
2. Voix de l'avatar (Anam, HeyGen, Tavus, LemonSlice selon le fournisseur) dans la langue de la session ; repli vocal
   documenté si le fournisseur n'a pas la langue.
3. Mesure de synchro `avatar_av_sync` ventilée par langue.
4. Français strictement identique (requêtes avatar comparées à main).

## Limites

Aucune migration, Edge Function, base Notion ou réglage sans accord explicite d'Ulrich ; aucune traduction écrite ni
validée par l'agent ; toute dépense (LLM, minutes d'avatar) annoncée avant ; Base Caractères Notion en lecture seule
(interdiction formelle) ; Notion limité à la tâche M ; un seul agent actif ; pas d'accès au Trousseau. Recette humaine
(synchro labiale EN et DE, ordinateur et iPad) : par Ulrich, non simulée.

## Validations et livraison

`npm run test:quality`, `npm run test:delivery`, `npm run test:e2e:prepush`. Branche du lot depuis main à jour, PR,
CI verte sur le HEAD exact, garde `~/CodeProjects/_shared/scripts/github-delivery-exec node
.github/scripts/ship-pr.mjs --pr N --head SHA --merge` en arrière-plan, nettoyage de notre branche, vérification de
main ; état courant, CHANGELOG et plan à jour.

## Clôture

Compte rendu (fait, vérifié, restant, SHA final), une seule action « À toi maintenant », puis le prompt de reprise
du lot suivant précédé de son explication (ce qu'il fait, pourquoi et enjeu, quand, avant de le lancer, comment), avec
cette même obligation.

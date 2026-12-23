# Plan — Audit technique d'Ava et système de design de l'admin

Plan validé par Ulrich le 21 décembre 2026 (main `6b8223b3`). Reprise : [lot A1](prompt_reprise_audit_technique_lot_a1.md).
Il remplace le lot 5 de [plan_admin_lisibilite.md](plan_admin_lisibilite.md).

## Contexte

Ulrich demande deux choses (21 décembre 2026) :

1. **Un audit technique sérieux** : code, sécurité, robustesse, latence. But concret : l'application doit tenir
   **20 conversations en même temps (2 vidéo + 18 voix)**.
2. **Une admin lisible** : aujourd'hui chaque page est construite différemment, tout est « à plat », on ne voit pas
   les champs en mode sombre, les réglages importants sont enfouis. Public visé : Romed et Benoît d'abord, Ulrich aussi.

Ce que l'exploration a déjà montré (à confirmer dans les lots, rien n'est corrigé ici) :

- **Charge** : aucun essai de charge n'existe. Les places simultanées (`acquire_conversation_seat`) sont éteintes par
  défaut. Tavus : 3 vidéos simultanées au forfait noté. Presque aucune fonction n'a de délai maximum sur ses appels
  sortants (seules `proxy-llm` et `query-rag` en ont).
- **Sécurité** : la protection des fonctions dépend d'un seul secret (`GAME_SECURITY_ENFORCED`) dont la valeur en
  ligne n'est pas vérifiée ; `proxy-stt-config` envoie une clé Gamilab permanente au navigateur ; le mot de passe
  public n'est contrôlé que dans le navigateur ; l'admin est lue dans deux tables différentes (`admin_users` côté
  base, `user_roles` côté fonctions) ; `embeddings` lisible par tous ; tables de mesure ouvertes en écriture.
- **Dette** : `IndexPRD4.tsx` 4 976 lignes, `strict: false`, une dizaine d'écrans morts, `drizzle/` inutilisé.
- **Interface** : 9 rubriques, 36 onglets, jusqu'à 4 niveaux. En sombre, le contour d'un champ est à 1,3:1 du fond
  (il faut 3:1) et les cartes à 1,05:1. Tout le texte est blanc pur (décision du 25 août) : plus de hiérarchie.
  156 tailles de texte en pixels, 400 couleurs codées en dur, 75 champs HTML bruts, 7 façons de faire un repli,
  5 façons de faire un en-tête. Le socle `src/components/admin/layout/` existe mais 5 ou 6 fichiers seulement
  l'utilisent. « Vidéo ou voix » se règle à 5 endroits, « personnages actifs » à 2.

Décisions d'Ulrich dans ce chat : audit d'abord ; admin seulement (écrans joueur inchangés) ; maquette validée avant
tout code d'interface ; rapport d'audit d'abord, Ulrich choisit les corrections ; essai de charge réel par paliers
courts à budget plafonné ; publication Lovable sur son accord, lot par lot.

## Méthode de travail (contrat demandé par Ulrich)

- **Un lot = un nouveau chat.** Aucun lot ne s'enchaîne dans le chat du précédent.
- **Valider ce plan ne lance pas le lot A1.** Dans ce chat, après validation, seul le « lot 0 » est fait (voir plus bas).
- Chaque lot commence par un cadrage d'environ 10 lignes, puis suit AGENTS : branche du lot, `test:quality`,
  `test:delivery`, `test:e2e:prepush` si `src/` change, PR, CI verte, fusion par la garde `ship-pr.mjs`, nettoyage.
- Avant fusion d'un lot de code : relecture par un sous-agent à contexte neuf.
- Chaque lot finit par : **compte rendu** (fait, vérifié, restant, captures réelles avant/après pour l'interface),
  **prompt de reprise expliqué** (`docs/prompt_reprise_<sujet>_lot_<id>.md` : ce qu'il fait, pourquoi, quand, avant de
  le lancer, comment), puis **arrêt**.
- Publication Lovable : jamais d'office. Le compte rendu dit « prêt à publier » ; Ulrich décide.
- Limites fixes : Lovable seule chaîne ; base Caractères Notion en lecture seule ; aucune action en production ;
  Gami DigiDouble exclu ; un seul agent sur Ava.

## Chantier A — Audit technique

### Lot A1 — Rapport d'audit (lecture seule, aucun correctif)
Livrable : `docs/audit_technique_20261222.md`, constats classés **grave / important / à surveiller**, chacun avec
preuve (fichier:ligne ou requête), effet pour 20 joueurs, correction proposée et taille.
- Code et dépôt : skills `security-review`, `engineering:tech-debt`, `engineering:code-review` ; `npm audit` ;
  sous-agents par domaine (fonctions, base, client du tour de parole, admin).
- État réel en ligne, lecture seule par le MCP Lovable Ava : valeur des drapeaux de sécurité, politiques RLS
  appliquées, `concurrency_limits`, conseils de sécurité, en-têtes HTTP servis.
- Points à trancher : les suspects de la section Contexte, plus fuites (écouteurs non retirés :
  `conversationTraceOutbox.ts`, `screenWakeLock.ts`), index manquants, quotas réels des forfaits Deepgram,
  OpenRouter, ElevenLabs, Voyage, Tavus/Anam pour 2 + 18.
- Fin du rapport : liste de lots de correction à cocher par Ulrich.

### Lot A2 — Essai de charge 2 vidéo + 18 voix
- Écrire `scripts/load/` : joueurs simulés qui jouent un vrai tour (jeton STT, `query-rag`, `proxy-llm`,
  `proxy-tts`, GM post-tour, places) contre **sandbox-ulrich**, jamais la production. Réutiliser
  `scripts/eval-judge/` (appels et mesures existants) et `authenticatedFunctionFetch` (`src/services/gameAuth.ts`).
- Coût estimé affiché avant chaque palier ; **plafond total 40 $**, arrêt automatique au-delà.
- Paliers 1 / 5 / 10 / 20, quelques minutes chacun ; les 2 vidéos sont 2 vrais appels humains pendant le palier 20.
- Mesures : premier son (médiane, p95), erreurs, 429, replis, places, charge de la base.
- Livrable : `docs/constat_essai_de_charge_lot_a2.md` avec verdict « tient / ne tient pas à 20 » et causes.

### Lots A3 à A6 — Corrections (seulement celles cochées par Ulrich)
Découpage prévu, à ajuster après A1 et A2 :
- **A3 Sécurité** : clé Gamilab temporaire, mot de passe public contrôlé côté serveur avec limite d'essais, une seule
  table d'admin, RLS resserrées (`embeddings`, tables de mesure). Migrations et fonctions par Lovable.
- **A4 Tenue en charge** : délai maximum sur tous les appels sortants des fonctions (reprendre `fetchWithTimeout` de
  `proxy-llm` dans `_shared/`), places simultanées réglées pour 2 + 18, replis vérifiés.
- **A5 Latence** : seulement si A2 montre une dégradation sous charge.
- **A6 Ménage** : écrans et services morts, `drizzle/`, dépendances vulnérables. Livré comme lot séparé.
- Après A3 et A4 : rejouer le palier 20 de A2 (même script) pour prouver le gain.

## Chantier B — Système de design et navigation de l'admin

**Remplacé le 23 décembre 2026 par [plan_admin_v2.md](plan_admin_v2.md)** : Ulrich a écarté la maquette B1 et retenu la
proposition de Gemini, corrigée. Les lots B2 à B7 ci-dessous ne se lancent plus ; leur contenu est repris dans les lots 1 à 9
du nouveau plan. Texte gardé pour l'historique.

### Lot B1 — Maquette cliquable (aucun code dans l'app)
**Fait le 22 décembre 2026, à valider par Ulrich, puis Romed et Benoît** : [maquette](maquettes/admin_lot_b1.html),
[captures](captures/admin_maquette_lot_b1/). B2 ne démarre qu'après cette validation :
[prompt B2](prompt_reprise_admin_design_system_lot_b2.md).

Une page HTML autonome, sombre et claire, à valider par Ulrich, puis Romed et Benoît. Skills : `design:design-system`,
`design:design-critique`, `design:accessibility-review`, `design:ux-copy`. Elle montre :
- **Les surfaces** : fond, carte, champ nettement distincts (contour de champ ≥ 3:1), onglet actif évident.
- **Le texte sur 3 niveaux** (titre, texte, aide) avec contraste AA. Cela revient sur « tout en blanc pur » du
  25 août : montré avant/après, Ulrich tranche.
- **Un seul gabarit de page** : en-tête, Essentiel déplié, Réglages fins repliés, Expert replié, une barre
  d'enregistrement. Un seul modèle de ligne « libellé + champ + aide ».
- **Une nouvelle navigation** : menu latéral par tâche au lieu de 36 onglets, recherche de réglage (`ui/command.tsx`
  existe), page « Réglages essentiels » qui regroupe ce qui est enfoui (personnages actifs, vidéo ou voix, mains
  libres, langues, places).
- **3 pages refaites** comme preuve : Conversation › Orchestration, Technique › TTS, Données › Sessions.
- Un tableau « où va chaque onglet actuel » (36 lignes) et les libellés tous en français.
- Recette : 5 tâches « trouve ce réglage » données à Romed et Benoît sur la maquette.

### Lot B2 — Socle (effet visible partout, aucune page déplacée)
- Jetons dans `src/index.css` (sombre et clair) et `tailwind.config.ts` : surfaces, contours, 3 niveaux de texte,
  échelle de tailles (fin des `text-[10px]`).
- Composants `src/components/ui/` : `input`, `textarea`, `select`, `card`, `tabs`.
- Compléter `src/components/admin/layout/` (déjà : `AdminPanelHeader`, `AdminSection`, `AdminActionBar`,
  `SliderRow`, `InfoHint`) avec `SettingRow`, `Stat`, un seul repli. Page catalogue sous `/__preview`.

### Lot B3 — Navigation
`src/services/adminNavigation.ts`, `src/pages/Admin.tsx`, `Admin.navigation.test.ts` : nouvelle structure validée en
B1, redirection de toutes les anciennes adresses, recherche, page « Réglages essentiels » (les réglages ne sont pas
dupliqués : même clé, même enregistrement).

### Lots B4 à B6 — Pages au gabarit, par rubrique
Même opération partout : en-tête commun, `SettingRow`, champs `ui/` à la place des champs HTML bruts, suppression
des doublons locaux (`Group`, `Hint`, `TextField`, `Metric`, `KPI`…), couleurs par jetons.
- B4 : Conversation et Personnages. B5 : Diffusion, Vidéo, Données. B6 : Qualité et Technique avancée.
- Aucune donnée, aucune clé de réglage ne change.

### Lot B7 — Verrou et recette
Règle de lint qui refuse dans l'admin les champs HTML bruts, les couleurs codées en dur et les tailles en pixels.
Recette par Romed et Benoît (les 5 tâches de B1, sur l'app). Mise à jour de `docs/plan_admin_lisibilite.md` (son
lot 5 est remplacé par ce plan).

## Ordre proposé

(Depuis le 23 décembre, « B2 à B7 » se lit « lots 1 à 9 de [plan_admin_v2.md](plan_admin_v2.md) ».)

A1 → A2 → **B1** (la maquette se relit pendant qu'Ulrich choisit les corrections) → A3 → A4 → (A5) → B2 → B3 →
B4 → B5 → B6 → B7 → A6. Aucun lot d'interface risqué avant les tests de Benoît du 26 décembre.

## Lot 0 — enregistrement du plan (fait le 21 décembre 2026)

1. Enregistrer ce plan : `docs/plan_audit_technique_et_design_system_admin.md`.
2. Écrire `docs/prompt_reprise_audit_technique_lot_a1.md`.
3. Une entrée dans `docs/etat_courant.md` et le CHANGELOG ; lien depuis `docs/plan_admin_lisibilite.md`.
4. Livraison documentaire (branche, PR, fusion par la garde). Compte rendu avec le prompt A1 expliqué. **Arrêt.**

## Vérification

- **Lot 0** : fichiers présents sur `origin/main`, code inchangé, liens relus.
- **A1** : chaque constat grave a une preuve rejouable ; l'état en ligne est lu, pas supposé.
- **A2** : script rejouable (`npm run load:…`), coût réel sous le plafond, tableau par palier.
- **Corrections** : test qui échoue avant, passe après ; `test:rls` et tests d'intégration ; palier 20 rejoué.
- **Interface** : captures réelles sombre et clair avant/après dans `docs/captures/`, contrastes mesurés (champ
  ≥ 3:1, texte ≥ 4,5:1), `test:e2e:prepush`, anciennes adresses redirigées, recette Romed et Benoît.

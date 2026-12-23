# Audit critique de la maquette B1 et proposition UX/UI V3 de l'admin Ava

- **Date** : 23 décembre 2026 *(mise à jour V3 suite aux arbitrages et captures d'Ulrich)*
- **Objet** : challenger le prototype B1 ([`docs/maquettes/admin_lot_b1.html`](maquettes/admin_lot_b1.html)) et affiner la proposition sur l'identité visuelle, l'élimination des redondances, la montée à **4 personnages (Max, Emma, Ava, Léo)**, les filtres **Essentiel / Spécifique à cet environnement** et la séparation **Tests internes vs Public / Testeurs externes**.
- **Maquette V3 cliquable** : [`docs/maquettes/admin_contre_proposition.html`](maquettes/admin_contre_proposition.html) (sombre et clair, autonome, aucune modification du code applicatif).
- **Périmètre** : audit et simulation uniquement. Aucun fichier de `src/`, `supabase/` ou de la configuration n'est touché.

---

## 1. Arbitrages d'Ulrich intégrés dans la V3 (23 décembre 2026)

1. **Direction visuelle fidèle aux captures existantes**
   - **Noir charbon cinéma profond** (`#07080A` → `#0B0D11` → `#101318` → `#171B22`) au lieu du bleu-slate générique de la V2, avec bordures nettes conformes WCAG AA (champ ≥ 3:1, 3 niveaux de texte ≥ 4,5:1).
   - **Rouge Ava vermillon (`#E0352E`)** pour les contrôles actifs (switches, curseurs, sélections, boutons primaires, radar 5 axes, coupe-circuit) associé à une **palette multi-couleurs sémantique** (violet, émeraude, ambre, bleu, orange, jaune, rose) pour différencier les pôles, les étapes de latence et la portée d'un écran.
   - **Niveau de détail des captures conservé** : 8 KPI sparklines + courbe multi-étapes p50/p95 dans *Alertes & Latences* ; accordéons Audio / Tempérament / Vidéo + ligne `Joué` + radar 5 dimensions dans *Personnages*.

2. **Zéro redondance — Un seul endroit de vérité par réglage**
   - **Cockpit en lecture seule + liens directs** : aucun réglage dupliqué depuis les pages métier, à la **seule exception du coupe-circuit d'urgence « Voix partout »** (directement relié à *Festival & Capacité*).
   - **Diffusion & Festival en 3 pages nettes, sans doublon** :
     1. **Festival & Capacité** : lieu unique pour l'occupation live, le coupe-circuit *Voix partout*, les places simultanées (`2 vidéo + 18 voix`), les stations vidéo, l'enveloppe, le plafond vidéo/jour et les tarifs.
     2. **Appareils & Langues** : lieu unique pour l'interrupteur vidéo global, la matrice `Smartphone | Tablette | Ordinateur` (prévue pour 4 personnages), les 4 langues (FR/EN/DE/ES) et le comparateur d'environnements en lecture seule.
     3. **Accès & Invitations** : lieu unique pour les invitations des **testeurs externes** et le mot de passe public (Production).

3. **4 personnages partout : Max, Emma, Ava et Léo**
   - **Vue 4 colonnes côte à côte (`Max | Emma | Ava | Léo`)** sur *Personnages*, responsive (`4 cols` → `2×2` → `1 col`).
   - Place prévue partout ailleurs : *Cockpit*, *Appareils & Langues*, *Sessions* (filtre), *Alertes & Latences* (filtre), *Voix & Écoute* (preview) et *Identifiants / Fiches*.

4. **Hiérarchie par défaut : `Essentiel` d'abord + `Spécifique à cet environnement`**
   - Chaque page de réglages s'ouvre sur **`Essentiel`** par défaut (jamais `Tout voir` par défaut).
   - Barre uniforme : `Essentiel` · `+ Réglages fins` · `+ Expert` · `Tout voir` · **`Spécifique à cet env (N)`**.
   - **Référence commutable en 1 clic** (`Production` par défaut en sandbox, ou `sandbox-ulrich`), avec repère violet sur chaque champ spécifique, affichage de la valeur de référence et bouton `Aligner`.

5. **Séparation claire : Utilisateurs & Testeurs externes vs Tests internes**
   - **Pôle dédié `Tests internes & Labo`** (teinte ambre dédiée) regroupant :
     - **Modes de test interne** : `Mode test cinématiques & extraits` (`LIVE_TEST_MODE`, notes 0–5 + dictée vocale), `Présentation vidéo smartphone (en mesure)`, prototypes temporaires.
     - **Essais voix & Labo RAG** : atelier comparatif TTS et laboratoire RAG.
     - **Traces & Notation IA** : Traces d'un tour (`Traces Max`) et `LLM-as-Judge`.
   - **Bandeau ambre discret** sur le *Cockpit*, *Cinématiques & Extraits* et *Accès & Invitations* **uniquement lorsqu'un mode de test interne est activé**, afin d'éviter de l'oublier avant une session de testeurs externes.

---

## 2. Architecture V3 (36 onglets → 20 pages, 2 niveaux max)

- **Accueil** : `Cockpit` *(lecture seule + coupe-circuit d'urgence)*
- **Pôle 1 — Expérience** *(4 pages — ce qui sort pour les joueurs)*
  - `Personnages (4)` · `Appel & Rythme` · `Game Master` · `Cinématiques & Extraits`
- **Pôle 2 — Diffusion & Festival** *(3 pages — zéro doublon)*
  - `Festival & Capacité` · `Appareils & Langues` · `Accès & Invitations`
- **Pôle 3 — Parties & Retours** *(3 pages)*
  - `Sessions` · `Questionnaires` · `Décisions vidéo`
- **Pôle 4 — Supervision** *(2 pages)*
  - `Alertes & Latences` · `Coûts & Conso`
- **Pôle 5 — Tests internes & Labo** *(3 pages — teinte ambre, équipe uniquement)*
  - `Modes de test interne` · `Essais voix & Labo RAG` · `Traces & Notation IA`
- **Pôle 6 — Moteurs IA (Technique)** *(3 pages — replié en Vue Équipe)*
  - `Voix & Écoute (TTS/STT)` · `Avatars vidéo` · `Modèles & Mémoire`
- **Pied de sidebar** : `Mode d'emploi & Schéma` + basculeur `Vue Équipe / Vue Complète` *(en Vue Équipe, seuls les Moteurs IA bas niveau sont repliés ; Tests internes reste accessible pour Romed et Benoît)*.

---

## 3. Correspondance complète des 36 onglets (zéro perte)

| # | Actuel (`adminNavigation.ts`) | Destination V3 (unique) | Portée |
|---:|---|---|---|
| 1 | Mon compte › Mode d'emploi | Mode d'emploi & Schéma | Lecture |
| 2 | Mon compte › Invitations de test | Diffusion › Accès & Invitations | Externe · Env |
| 3 | Mon compte › Comment ça marche | Mode d'emploi & Schéma › Schéma | Lecture |
| 4 | Données › Sessions | Parties & Retours › Sessions | Multi-env |
| 5 | Données › Questionnaires | Parties & Retours › Questionnaires | Multi-env |
| 6 | Contenu Notion › Sync Notion | Expérience › Personnages (Sync) | **Partagé Prod** |
| 7 | Contenu Notion › Vidéos | Expérience › Cinématiques & Extraits › Catalogue | **Partagé Prod** |
| 8 | Contenu Notion › Embeddings | Moteurs IA › Modèles & Mémoire › Fragments | **Partagé Prod** |
| 9 | Personnages › Éditeur personnage | Expérience › Personnages › Fiches | **Partagé Prod** |
| 10 | Personnages › Identifiants | Expérience › Personnages › Identifiants | **Partagé Prod** |
| 11 | Conversation › Orchestration | Expérience › Appel & Rythme *(Places → Festival)* | Isolé Env |
| 12 | Conversation › Réglages personnages | Expérience › Personnages (4 colonnes) | Isolé Env |
| 13 | Conversation › Réglages GM | Expérience › Game Master | Isolé Env |
| 14 | Conversation › Réglages des voix | Tests internes › Essais voix & Labo RAG | **Test interne** |
| 15 | Vidéo › Cinématiques | Expérience › Cinématiques & Extraits *(Mode test → Tests internes)* | Isolé Env |
| 16 | Vidéo › Extraits | Expérience › Cinématiques & Extraits › Extraits | Isolé Env |
| 17 | Vidéo › Décisions vidéo | Parties & Retours › Décisions vidéo | Multi-env |
| 18 | Vidéo › Importation vidéo | Expérience › Cinématiques & Extraits › Catalogue | **Partagé Prod** |
| 19 | Diffusion › Appareils | Diffusion › Appareils & Langues › Appareils | Isolé Env |
| 20 | Diffusion › Festival | Diffusion › Festival & Capacité | Isolé Env |
| 21 | Diffusion › Langues | Diffusion › Appareils & Langues › Langues | Isolé Env |
| 22 | Diffusion › Comparer environnements | Diffusion › Appareils & Langues › Comparer env. | Lecture |
| 23 | Qualité › Alertes | Supervision › Alertes & Latences › Alertes 24 h | Multi-env |
| 24 | Qualité › Latence & blocage | Supervision › Alertes & Latences › Par partie | Multi-env |
| 25 | Qualité › Latences PostHog | Supervision › Alertes & Latences › AVA & PostHog | Multi-env |
| 26 | Qualité › Laboratoire RAG | Tests internes › Essais voix & Labo RAG | **Test interne** |
| 27 | Qualité › LLM as judge | Tests internes › Traces & Notation IA | **Test interne** |
| 28 | Qualité › Traces Max | Tests internes › Traces & Notation IA | **Test interne** |
| 29 | Technique avancée › STT Config | Moteurs IA › Voix & Écoute › STT | Isolé Env |
| 30 | Technique avancée › RAG Config | Moteurs IA › Modèles & Mémoire › RAG | Isolé Env |
| 31 | Technique avancée › LLM Config | Moteurs IA › Modèles & Mémoire › LLM | Isolé Env |
| 32 | Technique avancée › TTS Config | Moteurs IA › Voix & Écoute › TTS | Isolé Env |
| 33 | Technique avancée › Streaming Avatar Config | Moteurs IA › Avatars vidéo | Isolé Env |
| 34 | Technique avancée › Consommation LLM | Supervision › Coûts & Conso › Modèles | Multi-env |
| 35 | Technique avancée › Consommation Voix | Supervision › Coûts & Conso › Voix | Multi-env |
| 36 | Technique avancée › Consommation Avatar | Supervision › Coûts & Conso › Avatars | Multi-env |

---

## 4. Prochaine étape

Si cette V3 te convient (ainsi qu'à Romed et Benoît sur les 5 scénarios), elle sert de référence unique pour enchaîner sur le **lot B2 (socle design system)** et le **lot B3 (navigation)** du plan [`docs/plan_audit_technique_et_design_system_admin.md`](plan_audit_technique_et_design_system_admin.md).

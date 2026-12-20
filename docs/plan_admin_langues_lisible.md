# Plan — Admin › Diffusion › Langues claire et à jour

Demande d'Ulrich (20 décembre 2026). La page Langues accumule les explications des lots multilingues M1 à M10c :
mentions de lot, états de chantier périmés, jargon (STT, TTS, « STT Config », « hérite », « rewrite rules »), codes de
langue non expliqués. On ne voit pas d'abord ce qui compte : quelles langues sont ouvertes, et ce que le jeu comprend
quand le joueur parle. Principes communs : [plan_admin_lisibilite.md](plan_admin_lisibilite.md) (gabarit Essentiel /
Réglages fins / Expert, une ligne d'aide par section, pas de phrase d'architecture interne à l'écran).

Le prompt de reprise annoncé (`docs/prompt_reprise_admin_langues_lot_1.md`) n'existait pas dans le dépôt au
20 décembre : le lot 1 suit la demande d'Ulrich du même jour.

**Rien ne bouge côté données** : mêmes clés `admin_settings` (`ava_locale_settings`, `ava_locale_services`), mêmes
valeurs, même URL (`/admin/diffusion/langues`), mêmes `id` de champs et `data-testid` utilisés par les tests
(`locale-status-*`, `locale-publication-*`, `effective-voice-*`, `locale-avatar-fieldset`, `publication-gate-*`). Aucune
nouvelle fonction ; aucun comportement du jeu changé ; la façade `src/services/stt` reste la seule entrée STT.

## Quatre questions, dans cet ordre

1. **Quelles langues sont ouvertes ?** — carte « Langues » : une phrase d'usage, une ligne d'état
   (« Anglais : sandbox · 336 textes à valider · Allemand : fermée »), les quatre statuts. Le reste en aide « ? ».
2. **Une langue peut-elle devenir publique ?** — dépliée : « Bilan avant publication ».
3. **Quels textes restent à traduire ?** — quatre sections repliées, chacune avec son état sur la ligne repliée
   (« Anglais : 1 / 337 validés · 336 à valider ») : écrans, répliques scriptées, questionnaire, vidéos.
4. **Comment le jeu écoute-t-il et parle-t-il ?** — dépliée : « En général, rien à changer », puis **Écoute** (un seul
   champ visible, « Langue écoutée », vide par défaut, son effet écrit dessous), puis repliés avec le nombre de réglages
   modifiés : Réglages fins de l'écoute, Voix du personnage, Avatar, Par appareil. Ligne repliée :
   « Anglais : écoute la langue de la partie · rien de modifié ».

Puis **Expert** (replié) : synchro des lèvres de l'avatar Anam.

Effet de « Langue écoutée » (lu depuis la règle elle-même, `sttLanguageRequest`, PR 580) :

| Valeur | Texte sous le champ |
|---|---|
| vide | « Le jeu comprend seulement l'anglais. » |
| `en-GB` | « Le jeu comprend seulement l'anglais, accent « en-GB ». » |
| `multi`, `auto`, `any` | « Le jeu devine la langue du joueur ; il comprend moins bien, surtout en français. » (ambre) |
| autre code | « « xyz » n'est pas reconnu : le jeu comprend seulement l'anglais. » |

## Inventaire des textes visibles (lot 1)

G = garder, R = réécrire, P = replier (aide « ? » ou section repliée), X = retirer.

### Carte « Langues » (`LocalesTab.tsx`)

| Texte | Décision |
|---|---|
| Titre « Langues » | G |
| « Langues jouables dans l'environnement X. » | R : « Choisissez quelles langues on peut jouer dans l'environnement X. » |
| Définition Fermée / Sandbox / Publique, français toujours public, sélecteur à l'accueil, `?lang=en` | P (aide « ? ») |
| « La langue est enregistrée sur la session ; l'écoute et la voix suivent la langue (services ci-dessous) ; les écrans joueur… (français en secours) » | X (architecture interne) |
| « Publique » seulement si tous les textes validés ; traductions communes, ouverture propre à chaque environnement | P (aide « ? ») |
| **« personnages au lot M4 »** | X — mention de lot, et périmé (M4 livré le 8 décembre) |
| Libellé « Anglais (English, en) » | R : « Anglais (English) » ; « Français » seul (code ISO retiré) |
| « « Publique » refusée : N texte(s) non validé(s), M périmé(s) (volet Traductions) » | R : renvoi vers « Traduire les textes des écrans » (début gardé, test E2E) |
| — | Ajout : ligne d'état par langue |

### Titres de sections

| Avant | Après |
|---|---|
| Porte de publication et validation · « anglais : écrans incomplets » | Une langue peut-elle devenir publique ? · « Anglais : pas encore, écrans à valider » |
| Traductions des écrans · « anglais : 1/337 validés » | Traduire les textes des écrans · « Anglais : 1 / 337 validés · 336 à valider » |
| Répliques scriptées des personnages | Traduire les répliques scriptées des personnages |
| Questions du questionnaire | Traduire les questions du questionnaire |
| Textes des vidéos | Traduire les textes des vidéos |
| Services par langue (écoute, voix, avatar) | Comment le jeu écoute-t-il et parle-t-il ? · état d'écoute et réglages modifiés |
| Synchro labiale par langue (Anam) | Expert : synchro des lèvres de l'avatar Anam · « mesures, lecture seule » |

### Bilan avant publication (`PublicationGatePanel.tsx`)

| Texte | Décision |
|---|---|
| « Porte de publication — bilan par portée » | R : « Bilan avant publication » |
| « Ce que la porte dirait aujourd'hui, recalculé depuis… » | P (aide) |
| « Seuls les écrans bloquent « Publique » ; les autres portées sont signalées sans bloquer, **en attendant la décision d'Ulrich**. Rien n'est modifié ici. » | R : « Seuls les textes des écrans bloquent « Publique » ; les autres sont signalés sans bloquer. » — état de chantier retiré ; « Rien n'est modifié ici » était faux (les boutons « Terminer » écrivent), précisé dans l'aide |
| « brouillon(s) LLM », « appel(s) LLM » | R : « IA » |
| Badges « Porte franchie / refusée (écrans) », tableau | G (tests) |

### Textes des écrans (`TranslationsPanel.tsx`)

| Texte | Décision |
|---|---|
| Titre « Traductions » | R : « Textes des écrans » |
| Paragraphe de 6 lignes (cycle Brouillon → Relu → Validé, périmé, export) | R + P : une ligne (« Ce que le joueur lit à l'écran. Une traduction vaut pour toutes les sandboxes et la production. ») ; le reste en aide |
| **Alerte « …migration du lot M3c à faire appliquer par le chat Lovable »** | R : « Les traductions sont introuvables dans cette base : prévenir l'équipe technique. » Vérifié en lecture seule par le MCP Lovable le 20 décembre : `translations_global` existe (1 152 lignes, 325 textes d'écran anglais validés). Table commune aux cinq environnements (sans colonne d'environnement), lue dans la base du projet Lovable Ava. L'alerte reste comme filet, sans mention de lot. |
| « Brouillons LLM », badge « LLM » | R : « IA » |

### Répliques, questionnaire, vidéos (`CharacterLinesPanel`, `QuestionnaireLinesPanel`, `VideoTextsPanel`)

| Texte | Décision |
|---|---|
| Paragraphes de 3 à 5 lignes | R : une ligne d'usage + avertissement production en gras ; détails en aide |
| « Une réplique validée est dite en production dès sa validation, dans toutes les sandboxes aussi » | R : « …est dite aussitôt, production comprise » |
| « appel LLM », « brouillon(s) LLM » | R : « IA » |

### Écoute et voix (`LocaleServicesPanel.tsx`)

| Texte | Décision |
|---|---|
| Titre « Services par langue » (doublon du titre de section) | X |
| **« Écoute (STT) et voix (TTS)… Un champ vide hérite : appareil × langue, puis langue… Les personnages parlent encore français : leurs textes arrivent au lot M4. »** | R : « En général, rien à changer : chaque langue écoute et parle sa propre langue. » + aide sans « hérite » ; « lot M4 » retiré (périmé) |
| Liste « Langue réglée » « Anglais (en) » | R : « Anglais » |
| Légende « Écoute (STT) » | R : « Écoute — Ce que le jeu comprend quand le joueur parle. » |
| Champ « Code de langue », exemple grisé « en seul » | R : « Langue écoutée », vide, sans exemple grisé, effet écrit dessous ; aide « ? » |
| Paragraphe « Code vide… « multi »… Ouais, D'accord… Gamilab passe à Deepgram » | R : effet sous le champ ; Gamilab dans les réglages fins |
| « Fournisseur », option « Celui de STT Config » | P (Réglages fins) + R : « Service de reconnaissance », « Le réglage général » |
| « Modèle », exemple grisé « celui de STT Config » | P + R : « Modèle (choisir d'abord un service) », sans exemple grisé |
| « Noms propres ajoutés au dictionnaire » | P (Réglages fins), G |
| Légende « Voix (TTS) », « Code de langue envoyé au moteur » | P (Voix du personnage) + R : « Langue envoyée à la voix » |
| « Gradium le reçoit en « rewrite rules »… » | R + P (aide, sans « rewrite rules ») |
| Exemple grisé « Léo = Lé-o », « voix française » dans chaque voix | X ; une ligne « Voix vide : la voix française du personnage… » |
| « Avatar vidéo », paragraphe de 6 lignes sur le repli vocal | P (Avatar) + R (aide) ; « Voix vide : la voix du personnage. » |
| « Par appareil dans cette langue », lignes « Joué · … » | P (Par appareil), G |

### Expert (`LocaleAvatarSyncPanel.tsx`)

| Texte | Décision |
|---|---|
| « Mesures `avatar_av_sync`… » | R : sans nom technique ; tolérance en aide |
| **« Sans langue (avant M1) »** | R : « Sans langue (parties anciennes) » |
| « (droits admin ou table voice_turn_events) » | R : « (droits admin ou mesures absentes) » |

Hors page : Admin › Qualité › Alertes renvoyait à « Porte de publication » ; renvoie à la nouvelle section.

## Vérification

- `LocalesTab.test.tsx` : ordre des sections, déplié / replié, effet de l'écoute, et **aucun texte visible** avec
  « lot M », « M1…M10 », « STT Config », « hérite », STT, TTS, « rewrite rules ».
- `localeServicesSummary.test.ts` : effet lu de la règle d'écoute (vide, `en-GB`, `multi`/`AUTO`/`any`, autre code),
  compte des réglages modifiés.
- `LocaleServicesPanel.test.tsx` : même enregistrement qu'avant (mêmes clés et valeurs), champ vide sans exemple grisé,
  effet et compteurs.
- Captures avant / après (aperçu avec session simulée, 1 920 px, ×2) :
  [captures/admin_langues_lot_1](captures/admin_langues_lot_1/).

## Lots

- **Lot 1 — Langues** (ce document, 20 décembre 2026) : livré par la PR du lot.
- **Lot 2 — Diffusion › Appareils**, même remise à plat : [prompt de reprise](prompt_reprise_admin_appareils_lot_1.md).

Recette humaine distincte de la livraison : Ulrich, puis Romed et Benoît, disent s'ils comprennent la page sans aide.

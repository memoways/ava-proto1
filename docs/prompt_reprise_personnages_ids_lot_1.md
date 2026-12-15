# Reprise — Personnages : tous les IDs au même endroit, prêts à publier (lot 1)

Prompt autonome, à coller dans un nouveau chat sur ava-proto1 (main à jour). Demande d'Ulrich du 15 décembre 2026.

## Objectif
Un écran « Personnages › Identifiants » (Admin, sous Réglages personnages ou Streaming Avatar Config) où les **4 personnages**
(Max, Emma, Ava, Léo — `AVA_CHARACTER_REGISTRY`) ont, sur une seule ligne chacun, leurs identifiants : **vidéo par service**
(Tavus Face ID, Anam avatar + voix, HeyGen avatar + voix, LemonSlice agent, Nuance persona, ou « Pas de vidéo ») et **voix par
fournisseur** (Gradium, Fish, ElevenLabs, Inworld, Cartesia). Rien à recopier ailleurs. Un personnage ne peut être **activé**
(Réglages personnages) que si tout ce qu'il faut est présent ; l'écran dit en une ligne ce qui manque.

## État vérifié le 15 décembre 2026 (lecture seule)
- Registre : `max`, `emma` actifs ; `ava`, `leo` « unavailable ». Lignes `character_runtime_profiles` existent pour les 4 dans les
  5 environnements ; Ava et Léo : `enabled=false`, sans fiche Notion, sans phrase d'ouverture, sans portrait, sans voix
  (Léo : aucun fournisseur TTS, rien de validé ; Ava : prompt et RAG « validés », reste vide).
- Voix : `ava_tts_character_voices` ne contient que `max` et `emma` (code : `src/services/tts/characterVoices.ts`,
  `VOICE_CHARACTERS` liste déjà les 4 mais aucune donnée pour Ava/Léo).
- Vidéo : `TAVUS_AVATAR_CHARACTERS = ["max","emma"]` (`src/services/streamingAvatar/types.ts`) ; le bloc Tavus par personnage
  de Streaming Avatar Config n'affiche que ces deux-là ; `characterLinks` accepte n'importe quelle clé mais l'éditeur
  (`src/components/admin/CharacterVideoLinkEditor.tsx`) est appelé depuis Réglages personnages, carte par carte.
- Contrôles de préparation (`readiness()` dans `CharacterRuntimeSettingsTab.tsx`) : fiche Notion, prompt, RAG, portrait,
  phrase d'ouverture, fournisseur + voix TTS, tests qualitatifs, isolation. **Aucun contrôle sur l'avatar vidéo** (ni Face ID
  Tavus, ni avatar Anam…) et rien ne vérifie que la voix existe pour le fournisseur choisi dans le catalogue.
- Avatars communs à tous les environnements depuis la PR 537 (`avatarIdentity.ts`, ligne production) : le nouvel écran doit
  écrire par ce chemin (`saveStreamingAvatarSettingsToDB`), jamais en copie par sandbox. Les voix du catalogue, elles,
  sont encore par environnement (fusion prod ← sandbox) : décider avec Ulrich si elles deviennent communes aussi.
- Les écrans actuels : `StreamingAvatarConfigTab.tsx` (1 324 lignes, un fournisseur à la fois, longs blocs), `TavusFaceTrainer.tsx`,
  `CharacterRuntimeSettingsTab.tsx` (522 lignes, une carte par personnage avec 8 contrôles).

## À faire (un seul lot)
1. **Lire** AGENTS.md, `docs/etat_courant.md`, `plan_avatar_video_par_personnage.md`, ce prompt. Vérifier les lignes en base
   (Lovable MCP, SELECT seulement) avant de coder.
2. **Registre unique des personnages** : dériver toutes les listes en dur (`TAVUS_AVATAR_CHARACTERS`, `VOICE_CHARACTERS`) du
   registre, pour que les 4 apparaissent partout sans retouche à l'ajout d'un cinquième.
3. **Écran « Identifiants »** : un tableau personnages × (vidéo, voix par fournisseur), état par ligne (✓ complet / ⚠ manque X),
   champs repliés par défaut, une seule sauvegarde. Peu de texte : le titre, l'état, le champ. Reprendre le Face Trainer pour
   attribuer un Face sans le copier à la main.
4. **Garde de publication** : nouveau contrôle dans `readiness()` « Avatar vidéo » (ID du service choisi présent, ou « Pas de
   vidéo » explicite) et « Voix du fournisseur choisi présente dans le catalogue » ; le bouton Activer reste grisé tant qu'un
   contrôle manque ; le motif se lit sans scroller. Ne pas recréer de fiche Notion ni toucher à la **Base Caractères Notion
   (lecture seule, interdiction formelle)**.
5. **Simplifier Streaming Avatar Config** : séparer « Fournisseur et délais » de « Identifiants » (désormais dans le nouvel
   écran) ; supprimer les doublons de champs ; lien clair entre les deux.
6. Tests : registre à 4 personnages, garde (manque Face / voix / Notion), écriture par la ligne production, normalisation.

## Hors lot
Aucune écriture production sans accord d'Ulrich (il a donné le sien le 15/12 pour l'alignement des avatars de Max/Emma, pas
pour ceci) ; créer les fiches Notion d'Ava et Léo ; générer voix ou visages ; activer Ava ou Léo.

## Questions à poser à Ulrich avant de coder (1 message, mécanisme + exemple)
- Les voix par fournisseur deviennent-elles communes à tous les environnements, comme les avatars ? (Aujourd'hui une sandbox peut
  avoir sa voix ; communes = plus de recopie, mais un changement part en production.)
- Ava et Léo : visibles dans l'écran dès maintenant (grisés « incomplet »), ou masqués tant que leur fiche Notion n'existe pas ?

## Livraison et clôture
Branche de lot, PR, CI complète une fois, `node .github/scripts/ship-pr.mjs --pr N --head SHA --merge` via
`~/CodeProjects/_shared/scripts/github-delivery-exec`, STORY/CHANGELOG/HANDOFF/`etat_courant.md` dans la branche. Puis **s'arrêter**
et donner le prompt de reprise du lot suivant, avec son explication (ce qu'il fait, pourquoi, quand, avant de le lancer, comment).

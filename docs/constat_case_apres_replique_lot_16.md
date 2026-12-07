# Constat — case « Après la réplique » par vidéo (souvenirs et extraits vidéo, lot 16)

7 décembre 2026.

## 1. Décisions d'Ulrich à l'ouverture

- L'agent ajoute la seule propriété « Après la réplique » dans Vidéos AVA ; Ulrich coche.
- Reprendre le correctif de la PR #418 puis la fermer.
- Relever la limite d'attente « À la phrase repère » de 20 s à 45 s.

## 2. Livré

- Notion : case à cocher créée (workspace Gamilab vérifié). Aucune vidéo cochée, aucune autre écriture dans la base.
- Base : `supabase/migrations/20261207150000_video_triggers_after_reply.sql`.
- Synchronisation : la case n'est écrite que si la propriété est lue ; colonne absente → nouvel essai sans elle ;
  réponse `video_after_reply_synced`.
- Appel : `extractPresentation` rend « interrupt » pour une vidéo cochée. Même mécanisme que « Après la réplique » général.
- Admin : état de la case dans l'onglet Extraits ; ligne dans « Décisions vidéo » (`afterReplyBox`).
- Calage : 45 s ; sans voix audible, la vidéo est rendue disponible et le journal le dit.

Cinématiques : la case ne change rien pour elles.

## 3. Limites

- Réplique très courte : si le choix de l'extrait arrive après la fin de la voix, l'extrait est abandonné
  (`extract_reply_over`), comme aujourd'hui pour un extrait parlé. La case ne fait pas attendre le micro pour ce choix.
- Le texte d'aide du réglage « À la phrase repère » dit encore qu'un repère introuvable démarre tout de suite, ce qui n'est
  plus vrai depuis le lot 14. Non corrigé.
- Vidéo en erreur : reprise assurée par la machine de transition existante, non rejouée de bout en bout pour un extrait.
- Mains libres : couvert par les tests existants des cinématiques interruptives, pas par un test propre à l'extrait.

## 4. Validations locales

lint (0 erreur), typecheck, `test:regression`, `test:delivery` verts. `test:quality` : 2783/2790 ; les 7 échecs étaient des
dépassements de 5 s sur une machine très chargée (charge ≈ 190), les 5 fichiers relancés avec 30 s : 48/48. Nouveau test de
bout en bout : extrait coché, réglage « À la phrase repère », joué après la voix, « Passer », micro rendu. La CI de la PR fait foi.

## 5. Mise en service (7 décembre, faite)

Avec l'accord d'Ulrich : migration `after_reply` appliquée, `sync-notion` redéployée et prouvée par la synchronisation,
site publié sur `8689c068`, écoute d'Ulrich réussie (vidéo de l'hôtel après la parole), journal conforme.

Non réécouté : un extrait silencieux **non coché** à la phrase repère.

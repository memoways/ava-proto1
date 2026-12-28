# Lot — Plus aucun personnage muet à cause d'une fiche (28 décembre 2026)

**Origine.** Après la synchronisation du 28 décembre, la « Situation actuelle » d'Emma, plus longue,
dépassait un plafond : chaque tour échouait et elle ne disait que des phrases de secours. Rien ne l'a signalé.

1. **Aucun refus pour une question de taille.** Un texte obligatoire trop long agrandit la place du noyau,
   dans les quatre variantes de prompt ; la variante du jeu, `optimized_v3`, l'annonce (`core_enlarged`). Les refus d'identité, de fiche
   absente ou de champ essentiel vide restent : ils protègent d'un personnage faux.
2. **Contrôle après chaque écriture de fiche** (Synchro Notion, « Relire dans Notion », enregistrement) :
   `characterSheetCheck.ts` prépare une vraie réplique longue avec le code du jeu, sans appel de modèle ni écriture.
   Verdict par personnage : peut répondre, à surveiller, ne peut pas répondre. Un bouton le relance à la demande.
3. **Signal en jeu.** Une phrase de secours s'inscrit dans `voice_error_events` (`llm`, `character_rescue_line`) avec
   sa cause : visible dans Alertes. Aucun Telegram de plus (le déclencheur ne suit que `stt` et `video`).

Reste une limite : 120 000 caractères par demande dans `proxy-llm`. Le contrôle avertit dès 80 % et bloque au-delà.
Hors lot : aucune écriture dans Notion, aucune migration, aucune Edge Function.

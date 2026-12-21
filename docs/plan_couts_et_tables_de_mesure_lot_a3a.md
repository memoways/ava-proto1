# Audit technique, lot A3a : coûts des joueurs anonymes et tables de mesure (F1 + G3)

Suite du [constat A2](constat_essai_de_charge_lot_a2.md) et du [rapport A1](audit_technique_20261222.md) (G3, I4).
Lot du 21-22 décembre 2026. Rien ne change dans le jeu.

## Cadrage

1. **F1** : la ligne de coût `llm_usage` reçoit un id fait par l'app ; elle n'est plus relue après l'insertion. La relecture
   demandait le droit de lecture des admins : chaque insertion d'un joueur anonyme était refusée (403), donc aucun coût
   de joueur n'était écrit.
2. **I4** : le coût vient de la réponse d'OpenRouter (`usage.cost`, que `proxy-llm` demande déjà avec `usage.include`). Il est
   écrit dès l'insertion. Plus aucune demande différée pour un joueur. Pour un admin seulement, si la réponse n'a pas de
   coût : une seule demande, 30 s plus tard (avant : jusqu'à trois demandes, à +15, +30 et +60 s, pour tout le monde).
3. **G3** : sur `llm_usage`, `openrouter_cost_error_logs`, `audio_latencies` et `turn_latencies`, un joueur n'écrit que des
   lignes de sa propre session, ouverte depuis moins de 4 h (et du même environnement pour les deux tables de latence).
   C'est le modèle de `voice_turn_events`. Les admins gardent tout (politique « Named members full access »).
4. **Retirés** : l'insertion ouverte (`WITH CHECK (true)`), la modification par un joueur de toute ligne de moins de 2 h,
   tous les droits du rôle `anon`, et TRUNCATE, TRIGGER, REFERENCES pour `authenticated`. TRUNCATE ignore les règles
   d'accès : n'importe quel joueur pouvait vider ces tables.
5. **Champs bornés** par des contraintes `NOT VALID` : l'historique reste tel quel, toute nouvelle ligne est vérifiée
   (métadonnées ≤ 16 ko, message ≤ 2 000 caractères, coût entre 0 et 20 $ par appel, etc.). Plus grandes valeurs vues sur
   60 jours : 840 octets, 210 caractères, 0,149 $.
6. **Reporté, à faire en A4** : sortir le calcul d'alertes de l'insertion (une fois par minute et par environnement). Le
   déclencheur a été conçu « sans minuterie » le 19 décembre ; le remplacer change ce principe et le comportement des
   alertes, ce n'est pas une petite correction. Les tables étant fermées aux visiteurs sans session, un inconnu ne peut
   plus déclencher ce calcul en masse. Le cas « panne fournisseur » reste à mesurer.
7. **Reporté** : coût calculé et écrit par le serveur (`proxy-llm` avec la clé de service). Un joueur peut encore écrire un
   faux coût, mais seulement sur sa propre session et dans les bornes ci-dessus.

## Effets connus

- Les mesures de latence d'un joueur sans session (accueil, avant la création de la session) ne sont plus écrites :
  environ 5 % des lignes `audio_latencies` de joueurs sur 30 jours (93 à 96 % sont rattachées à leur session).
- Les bancs et le juge (admins, sans session) écrivent comme avant.
- Le site publié garde l'ancien code : pour un joueur anonyme, `llm_usage` reste refusée jusqu'à la publication. Rien ne
  change pour les admins. Aucune partie en production depuis 30 jours.

## Fichiers

- `src/services/llmUsageTracker.ts` : id fait par l'app, pas de relecture, une demande différée au plus (admin).
- `src/services/llmUsageMetrics.ts` : `readUsageCost`.
- `src/services/openRouterLLM.ts` : transmet `usage.cost` à la ligne.
- `scripts/load/player.ts` : le compteur de l'essai de charge lit l'id et le coût de la ligne envoyée.
- `supabase/migrations/20261222090000_measure_tables_owner_only.sql` ; test PGlite
  `src/integration/measureTablesRls.integration.test.ts` ; tests `src/services/llmUsageTracker.ownSession.test.ts`.

## Retour arrière

Recréer les politiques « Anon insert … » (`TO anon, authenticated WITH CHECK (true)`) et « Anon update recent … » ; les
contraintes se retirent par `ALTER TABLE … DROP CONSTRAINT …_bounded_fields`. Côté app, revenir au commit précédent.

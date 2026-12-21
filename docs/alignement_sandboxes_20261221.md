# Sandboxes de Romed et Benoît alignées sur celle d'Ulrich (21 décembre 2026)

**Fait le 21 décembre, en base seulement (aucun code, aucune migration, aucune publication, production non touchée).**

## Pourquoi
La tâche Notion « Tester les nouveautés… » disait deux choses qui faisaient craindre des bases différentes : le réglage
« l'image suit le moment raconté » serait allumé « seulement chez Ulrich », et Emma n'aurait « pas de visage vidéo » chez Benoît.

## Constat (lecture de la base, 21 décembre)
- `TOLD_MOMENT` (et `MEMORY_LINK`, `PRELOAD`, `UNSEEN_BALANCE`…) : **identiques dans les cinq environnements**, production comprise.
  La phrase de la tâche était périmée.
- Visage d'Emma : les identifiants sont **centraux** depuis le 15 décembre (ligne production de `ava_streaming_avatar_settings`,
  `characterIds`). Face Tavus d'Emma `r55021ba7bbe` (« Emma — 2026 12 19 », entraînée, existe chez Tavus) saisie le
  19 décembre 09:24 UTC ; Benoît et Romed ont Emma sur Tavus et la lisent. L'homme vu pendant les tests de Benoît (18 décembre
  et avant) venait de l'absence de visage d'Emma : elle prenait celui de Max. **Non vérifié en appel réel depuis.**
- Fiches (`character_prompts`), orchestration publiée, personnages : identiques chez Ulrich, Romed et Benoît.

## Écarts corrigés chez Romed et Benoît
| Réglage | Avant (Romed, Benoît) | Après |
|---|---|---|
| `ava_gameplay_settings.VOICE_HANDS_FREE.endOfSpeechFrom` | absent (= `words`) | `voice` (comme Ulrich) |
| Emma, `character_runtime_profiles.rugosite` | 2 | 3 (changée chez Ulrich le 20 décembre) |

Relu ensuite : `ava_gameplay_settings` identique à celui d'Ulrich ; rugosité d'Emma à 3 chez les trois.

## Écarts qui restent, voulus
- `ava_questionnaire_questions` (questions complémentaires) et état émotionnel : propres à chaque environnement (décision du 8 décembre).
- `ava_video_sync_history` : journal, pas un réglage.
- Max : Ulrich le règle en voix seule (`characterLinks.max.provider = none`) ; Romed et Benoît l'ont avec son visage Tavus.
- Production et sandbox-julien : non touchés (production : `LIVE_TEST_MODE` éteint, anglais « public », `endOfSpeechFrom` et
  rugosité d'Emma d'avant).

## Retour arrière
Ligne `admin_settings` `backup.align_romed_benoit_20261221` (environnement `prod`, clé non lisible par le public) : réglages de
jeu complets de Romed et Benoît et rugosité d'Emma d'avant.

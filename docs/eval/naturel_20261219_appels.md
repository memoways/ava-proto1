# Juge du naturel — appels réels

- Date : 2026-12-19 · juge `anthropic/claude-sonnet-5.5` · consigne `2026-12-19.1` (src/services/evalJudgeNaturalness.ts).
- 8 appels en français depuis le 2026-12-01 (`sandbox-ulrich`, `sandbox-romed`, `sandbox-benoit`, `sandbox-julien`), 2 passages, conversation entière ; appels avec les deux personnages d'abord, puis les plus récents. Production non lue.
- Lectures utilisables : 16 sur 16. Coût mesuré : 0.21 $.
- **Juge pas encore contrôlé** : ses notes ne valent rien avant comparaison avec les dix verdicts d'Ulrich.

| Note sur 5 | Max | Emma |
|---|---|---|
| Sonne humain | 2,3 | 2,2 |
| Surprend | 2,0 | 1,9 |
| Point de vue propre | 2,0 | 2,1 |
| Voix distincte | 2,0 | 2,0 |
| **Moyenne** | 2,1 | 2,0 |
| Lectures | 16 | 14 |

Écart moyen entre deux passages sur le même appel : 0,1 point (au plus 1,0).

**Lecture.** Les notes sont basses et stables, mais presque toutes à 2 : le juge distingue mal un appel d'un autre. Deux phrases de sa
consigne (« vaut 2 au plus ») y poussent. Avant de s'en servir pour classer des modèles : comparer aux verdicts d'Ulrich, puis vérifier
qu'il donne une note nettement plus haute à un dialogue écrit par un humain.

## Par appel

| Appel | Répliques | Passage | Max | Emma |
|---|---|---|---|---|
| `c65b7710` (sandbox-romed, 2026-12-17) | 22 | 1 | 3,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 2,0 / 2,0 |
| `c53cee99` (sandbox-benoit, 2026-12-16) | 30 | 1 | 3,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 3,0 / 2,0 |
| `a09519cf` (sandbox-benoit, 2026-12-11) | 14 | 1 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 2,0 / 2,0 |
| `3146f3d3` (sandbox-ulrich, 2026-12-05) | 10 | 1 | 2,0 / 2,0 / 2,0 / 2,0 | 3,0 / 3,0 / 2,0 / 2,0 |
| `8ce352f4` (sandbox-benoit, 2026-12-04) | 8 | 1 | 2,0 / 2,0 / 2,0 / 2,0 | 3,0 / 2,0 / 1,0 / 2,0 |
| `dc977f76` (sandbox-ulrich, 2026-12-03) | 8 | 1 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 1,0 / 1,0 / 2,0 |
| `bbfbf228` (sandbox-romed, 2026-12-01) | 26 | 1 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 3,0 / 2,0 |
| `cbc35fb1` (sandbox-ulrich, 2026-12-19) | 26 | 1 | 2,0 / 2,0 / 2,0 / – | – |
| `c65b7710` (sandbox-romed, 2026-12-17) | 22 | 2 | 3,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 2,0 / 2,0 |
| `c53cee99` (sandbox-benoit, 2026-12-16) | 30 | 2 | 3,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 3,0 / 2,0 |
| `a09519cf` (sandbox-benoit, 2026-12-11) | 14 | 2 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 2,0 / 2,0 |
| `3146f3d3` (sandbox-ulrich, 2026-12-05) | 10 | 2 | 2,0 / 2,0 / 2,0 / 2,0 | 3,0 / 3,0 / 3,0 / 2,0 |
| `8ce352f4` (sandbox-benoit, 2026-12-04) | 8 | 2 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 1,0 / 1,0 / 2,0 |
| `dc977f76` (sandbox-ulrich, 2026-12-03) | 8 | 2 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 1,0 / 1,0 / 2,0 |
| `bbfbf228` (sandbox-romed, 2026-12-01) | 26 | 2 | 2,0 / 2,0 / 2,0 / 2,0 | 2,0 / 2,0 / 3,0 / 2,0 |
| `cbc35fb1` (sandbox-ulrich, 2026-12-19) | 26 | 2 | 2,0 / 2,0 / 2,0 / – | – |

Ordre des notes : sonne humain / surprend / point de vue propre / voix distincte.

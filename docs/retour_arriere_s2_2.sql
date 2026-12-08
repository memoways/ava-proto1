-- Rollback of lot S2-2 (2026-12-08): restores prod, sandbox-romed, sandbox-benoit and sandbox-julien
-- from the in-database snapshot admin_settings key 'backup.s2_2_20261208' (environment prod).
-- Run as a whole, only on Ulrich's request. Settings edited after the alignment are overwritten.
begin;

delete from admin_settings a
where a.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien')
  and a.key like 'ava\_%' and a.key <> 'ava_video_sync_history'
  and not exists (
    select 1 from admin_settings b, jsonb_array_elements(b.value->'admin_settings') x
    where b.key = 'backup.s2_2_20261208' and x->>'key' = a.key and x->>'environment_id' = a.environment_id);

insert into admin_settings (key, environment_id, value, updated_at)
select r.key, r.environment_id, r.value, now()
from admin_settings b, jsonb_populate_recordset(null::admin_settings, b.value->'admin_settings') r
where b.key = 'backup.s2_2_20261208' and r.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien')
on conflict (key, environment_id) do update set value = excluded.value, updated_at = excluded.updated_at;

delete from character_prompts p
where p.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien')
  and not exists (
    select 1 from admin_settings b, jsonb_array_elements(b.value->'character_prompts') x
    where b.key = 'backup.s2_2_20261208' and x->>'character_id' = p.character_id::text and x->>'environment_id' = p.environment_id);

update character_prompts p set
  identite_fondamentale = r.identite_fondamentale, qui_tu_es = r.qui_tu_es, ce_que_tu_ne_fais_jamais = r.ce_que_tu_ne_fais_jamais,
  ce_que_tu_sais_utilisateur = r.ce_que_tu_sais_utilisateur, dynamique_conversation = r.dynamique_conversation,
  sujets_sensibles = r.sujets_sensibles, profondeur_par_niveau = r.profondeur_par_niveau, situation_summary = r.situation_summary,
  timeline = r.timeline, politique_relationnelle = r.politique_relationnelle, references_intellectuelles = r.references_intellectuelles,
  maniere_de_parler = r.maniere_de_parler, speech_states = r.speech_states, ce_que_tu_sais_aujourdhui = r.ce_que_tu_sais_aujourdhui
from admin_settings b, jsonb_populate_recordset(null::character_prompts, b.value->'character_prompts') r
where b.key = 'backup.s2_2_20261208' and p.character_id = r.character_id and p.environment_id = r.environment_id
  and p.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien');

update character_runtime_profiles p set
  display_name = r.display_name, enabled = r.enabled, notion_character_id = r.notion_character_id, opening_line = r.opening_line,
  portrait_url = r.portrait_url, tts_provider = r.tts_provider, tts_voice_id = r.tts_voice_id, prompt_validated = r.prompt_validated,
  rag_validated = r.rag_validated, qualitative_tests_validated = r.qualitative_tests_validated,
  knowledge_isolation_validated = r.knowledge_isolation_validated, metadata = r.metadata, rugosite = r.rugosite, updated_at = now()
from admin_settings b, jsonb_populate_recordset(null::character_runtime_profiles, b.value->'character_runtime_profiles') r
where b.key = 'backup.s2_2_20261208' and p.id = r.id
  and p.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien');

update experience_orchestration_versions set status = 'archived', archived_at = now(), updated_at = now()
where status = 'published' and environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien');

update experience_orchestration_versions v set status = 'published', archived_at = null, updated_at = now()
from admin_settings b, jsonb_array_elements(b.value->'experience_orchestration_versions') x
where b.key = 'backup.s2_2_20261208' and v.id::text = x->>'id'
  and v.environment_id in ('prod','sandbox-romed','sandbox-benoit','sandbox-julien');

commit;

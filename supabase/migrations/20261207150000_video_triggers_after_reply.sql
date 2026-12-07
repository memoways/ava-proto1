-- Memories and film extracts lot 16: per-video checkbox "Après la réplique" of
-- Notion "🎬 Vidéos AVA". Checked: the extract plays once the character has
-- finished speaking, whatever the general placement setting.
-- Additive, false by default: sync-notion fills it on its next run. Until this
-- is applied, sync-notion retries without the column.
-- Apply through Lovable Cloud (paste in its chat; it writes drizzle/migrations).
ALTER TABLE public.video_triggers
  ADD COLUMN IF NOT EXISTS after_reply boolean NOT NULL DEFAULT false;

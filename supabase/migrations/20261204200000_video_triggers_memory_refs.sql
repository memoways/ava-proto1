-- Memories and film extracts lot 1: which character memories a video shows,
-- synced from the "Timeline" text of Notion "🎬 Vidéos AVA" (format: max:J-1.11).
-- No memory text is stored here. The prefix says who holds the memory; who the
-- video may be offered to stays in `characters`.
-- Additive, no backfill: sync-notion fills it on its next run. Until this is
-- applied, sync-notion retries without the column.
-- Apply through Lovable Cloud (paste in its chat; it writes drizzle/migrations).
ALTER TABLE public.video_triggers
  ADD COLUMN IF NOT EXISTS memory_refs text[] NOT NULL DEFAULT '{}';

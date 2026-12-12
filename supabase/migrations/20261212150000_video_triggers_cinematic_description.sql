-- Cinematics-souvenirs lot 2: what a cinematic shows, filled in Notion « 🎬 Vidéos AVA »
-- by Ulrich or Romed from docs/eval/cinematiques_souvenirs_brouillon.md.
--   film_day : « Jour du film » (J-5 … J-1, aujourd'hui). Empty: the day of its earliest memory.
--   place    : « Lieu ».
--   ambiance : « Ambiance » box, ticked when a memory video may also serve as an abstract escape.
--              A video with neither memory nor day is always an ambiance.
-- Additive, nothing reads these columns before lot 3. Until this is applied, sync-notion
-- syncs everything else and reports `video_descriptions_synced: false`.
-- Apply through Lovable Cloud only, with Ulrich's agreement (paste in its chat; it writes drizzle/migrations).
ALTER TABLE public.video_triggers
  ADD COLUMN IF NOT EXISTS film_day text,
  ADD COLUMN IF NOT EXISTS place text,
  ADD COLUMN IF NOT EXISTS ambiance boolean NOT NULL DEFAULT false;

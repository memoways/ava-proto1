-- Cinematics plan, lot 2 (10 Dec 2026): live ratings of cinematics in « Mode test cinématiques ».
--
-- Additive only: one new table, no change to existing tables, data or functions.
-- Applied through the Lovable chat (it commits drizzle/migrations); this file is the reference copy.
--
-- Append-only: each tap is a row; the latest row of a showing wins when the admin reads them back.
-- `structured` is reserved for lot 4 (structured comments); `comment` and `missed` arrive with lots 3 and 4.
CREATE TABLE IF NOT EXISTS public.cinematic_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  turn_index integer,
  turn_id text,
  video_id uuid, -- no foreign key: a resync may recreate video rows, the rating must survive (same as experience_events)
  source text NOT NULL CHECK (source IN ('live', 'admin')),
  kind text NOT NULL CHECK (kind IN ('rating', 'comment', 'missed')),
  score smallint CHECK (score IS NULL OR score BETWEEN 0 AND 5),
  video_position_ms integer CHECK (video_position_ms IS NULL OR video_position_ms >= 0),
  reply_excerpt text,
  user_excerpt text,
  comment_text text,
  structured jsonb,
  rater uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cinematic_feedback_rating_has_score CHECK (kind <> 'rating' OR score IS NOT NULL),
  CONSTRAINT cinematic_feedback_missed_has_no_video CHECK (kind <> 'missed' OR video_id IS NULL)
);

COMMENT ON TABLE public.cinematic_feedback IS
  'Cinematic ratings and comments from « Mode test cinématiques » (live) and the admin (after the call). Never sent to characters or the Game Master.';

CREATE INDEX IF NOT EXISTS cinematic_feedback_session_idx ON public.cinematic_feedback (session_id, created_at);
CREATE INDEX IF NOT EXISTS cinematic_feedback_video_idx ON public.cinematic_feedback (video_id) WHERE video_id IS NOT NULL;

ALTER TABLE public.cinematic_feedback ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Session owners add live cinematic feedback" ON public.cinematic_feedback;
CREATE POLICY "Session owners add live cinematic feedback"
  ON public.cinematic_feedback FOR INSERT TO authenticated
  WITH CHECK (
    source = 'live'
    AND rater = (SELECT auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.sessions s
      WHERE s.id = cinematic_feedback.session_id AND s.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS "Admins read cinematic feedback" ON public.cinematic_feedback;
CREATE POLICY "Admins read cinematic feedback"
  ON public.cinematic_feedback FOR SELECT TO authenticated
  USING ((SELECT private.has_role((SELECT auth.uid()), 'admin'::app_role)));

DROP POLICY IF EXISTS "Named members full access to cinematic feedback" ON public.cinematic_feedback;
CREATE POLICY "Named members full access to cinematic feedback"
  ON public.cinematic_feedback FOR ALL TO authenticated
  USING ((SELECT private.is_admin_member((SELECT auth.uid()))))
  WITH CHECK ((SELECT private.is_admin_member((SELECT auth.uid()))));

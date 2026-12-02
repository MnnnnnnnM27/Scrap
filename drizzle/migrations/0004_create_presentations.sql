CREATE TABLE public.presentations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  content JSONB NOT NULL DEFAULT '{"slides":[],"customFonts":[]}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.presentations TO authenticated;
GRANT ALL ON public.presentations TO service_role;

ALTER TABLE public.presentations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners can view presentations"
ON public.presentations FOR SELECT TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Owners can create presentations"
ON public.presentations FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owners can edit presentations"
ON public.presentations FOR UPDATE TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

CREATE POLICY "Owners can delete presentations"
ON public.presentations FOR DELETE TO authenticated
USING (user_id = auth.uid());

CREATE INDEX presentations_user_updated_idx ON public.presentations (user_id, updated_at DESC);
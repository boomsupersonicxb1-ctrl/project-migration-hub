-- Run once in your existing Supabase project's SQL Editor.
-- These three tables are the public aviation feeds requested for Squawk3D.
-- No anonymous or authenticated writes are granted.
BEGIN;
ALTER TABLE public.atc_feeds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.atc_transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acars_messages ENABLE ROW LEVEL SECURITY;
GRANT USAGE ON SCHEMA public TO anon;
GRANT SELECT ON public.atc_feeds, public.atc_transcripts, public.acars_messages TO anon;
REVOKE INSERT, UPDATE, DELETE ON public.atc_feeds FROM anon;
DROP POLICY IF EXISTS squawk_public_atc_feeds ON public.atc_feeds;
CREATE POLICY squawk_public_atc_feeds ON public.atc_feeds FOR SELECT TO anon USING (true);
DROP POLICY IF EXISTS squawk_public_atc_transcripts ON public.atc_transcripts;
CREATE POLICY squawk_public_atc_transcripts ON public.atc_transcripts FOR SELECT TO anon USING (true);
DROP POLICY IF EXISTS squawk_public_acars_messages ON public.acars_messages;
CREATE POLICY squawk_public_acars_messages ON public.acars_messages FOR SELECT TO anon USING (true);
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['atc_feeds', 'atc_transcripts', 'acars_messages'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = t) THEN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
    END IF;
  END LOOP;
END $$;

CREATE TABLE IF NOT EXISTS public.squawk_sign_in_attempts (
  key text PRIMARY KEY,
  attempts integer NOT NULL,
  window_start timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.squawk_sign_in_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.squawk_sign_in_attempts FROM anon, authenticated;
GRANT ALL ON public.squawk_sign_in_attempts TO service_role;
CREATE OR REPLACE FUNCTION public.squawk_take_sign_in_attempt(_key text, _limit integer, _window interval)
RETURNS boolean LANGUAGE sql SET search_path = '' AS $$
  INSERT INTO public.squawk_sign_in_attempts AS a (key, attempts) VALUES (_key, 1)
  ON CONFLICT (key) DO UPDATE SET
    attempts = CASE WHEN a.window_start < now() - _window THEN 1 ELSE a.attempts + 1 END,
    window_start = CASE WHEN a.window_start < now() - _window THEN now() ELSE a.window_start END
  RETURNING a.attempts <= _limit;
$$;
REVOKE EXECUTE ON FUNCTION public.squawk_take_sign_in_attempt(text, integer, interval) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.squawk_take_sign_in_attempt(text, integer, interval) TO service_role;
CREATE OR REPLACE FUNCTION public.squawk_return_sign_in_attempt(_key text)
RETURNS void LANGUAGE sql SET search_path = '' AS $$
  UPDATE public.squawk_sign_in_attempts SET attempts = greatest(attempts - 1, 0) WHERE key = _key;
$$;
REVOKE EXECUTE ON FUNCTION public.squawk_return_sign_in_attempt(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.squawk_return_sign_in_attempt(text) TO service_role;
COMMIT;

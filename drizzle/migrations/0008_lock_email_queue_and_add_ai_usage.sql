-- Email queue wrappers run with owner privileges: server only.
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;

-- Server-only usage counter for free-plan AI allowances.
CREATE TABLE public.ai_usage (
  user_id uuid NOT NULL,
  kind text NOT NULL,
  period text NOT NULL,
  used integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, period)
);
REVOKE ALL ON public.ai_usage FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.ai_usage TO service_role;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.ai_usage IS 'Server-only. RLS has no policies on purpose: only edge functions read or write it.';

-- Atomic: concurrent requests cannot pass the limit together.
CREATE FUNCTION public.reserve_ai_usage(_user_id uuid, _kind text, _period text, _limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  IF _limit < 1 THEN
    RETURN false;
  END IF;
  INSERT INTO public.ai_usage AS u (user_id, kind, period, used)
  VALUES (_user_id, _kind, _period, 1)
  ON CONFLICT (user_id, kind, period)
  DO UPDATE SET used = u.used + 1, updated_at = now()
  WHERE u.used < _limit;
  RETURN FOUND;
END;
$$;

CREATE FUNCTION public.release_ai_usage(_user_id uuid, _kind text, _period text)
RETURNS void
LANGUAGE sql
SECURITY INVOKER
SET search_path = ''
AS $$
  UPDATE public.ai_usage SET used = greatest(used - 1, 0), updated_at = now()
  WHERE user_id = _user_id AND kind = _kind AND period = _period;
$$;

REVOKE EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.release_ai_usage(uuid, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_ai_usage(uuid, text, text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.release_ai_usage(uuid, text, text) TO service_role;
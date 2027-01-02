-- 1. Poll totals are written only by the vote function, never by API callers.
CREATE OR REPLACE FUNCTION public.protect_poll_totals()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.results := '{}'::jsonb;
      NEW.participant_count := 0;
    ELSE
      NEW.results := OLD.results;
      NEW.participant_count := OLD.participant_count;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_protect_poll_totals
BEFORE INSERT OR UPDATE ON public.live_polls
FOR EACH ROW EXECUTE FUNCTION public.protect_poll_totals();

REVOKE UPDATE, DELETE ON public.live_poll_votes FROM anon, authenticated;

-- 2. One validated, recorded vote per voter. Internal: not callable from the API.
CREATE OR REPLACE FUNCTION public.record_poll_vote(_code text, _choice text, _voter text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  poll public.live_polls%ROWTYPE;
  picked text := btrim(coalesce(_choice, ''));
  who text;
  vote_key text;
  earlier integer;
  inserted integer;
  stored text;
BEGIN
  IF _voter IS NULL OR length(_voter) < 8 OR length(_voter) > 500 THEN
    RAISE EXCEPTION 'Invalid voter';
  END IF;

  SELECT * INTO poll FROM public.live_polls WHERE code = _code AND is_active FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Poll not found or closed';
  END IF;

  IF poll.poll_type = 'wordcloud' THEN
    picked := lower(btrim(left(picked, 40)));
  ELSIF poll.poll_type = 'qa' THEN
    picked := btrim(left(picked, 300));
  ELSIF NOT (CASE poll.poll_type
      WHEN 'yes-no' THEN '["Yes","No","Need more info"]'::jsonb
      WHEN 'rating' THEN '["1","2","3","4","5"]'::jsonb
      ELSE coalesce(poll.options, '[]'::jsonb)
    END ? picked) THEN
    RAISE EXCEPTION 'Not an answer in this poll';
  END IF;
  IF picked = '' THEN
    RAISE EXCEPTION 'Empty answer';
  END IF;

  who := md5(poll.id::text || ':' || _voter);
  -- Q&A: one vote per question. Everything else: one vote per poll.
  vote_key := CASE WHEN poll.poll_type = 'qa' THEN who || ':' || md5(lower(picked)) ELSE who END;

  SELECT count(*) INTO earlier FROM public.live_poll_votes v
  WHERE v.poll_id = poll.id AND split_part(v.voter_id, ':', 1) = who;

  IF poll.poll_type IN ('qa', 'wordcloud') AND NOT (poll.results ? picked)
     AND (SELECT count(*) FROM jsonb_object_keys(poll.results)) >= 1000 THEN
    RAISE EXCEPTION 'This poll has reached its limit of different answers';
  END IF;
  IF earlier >= 50 THEN
    RAISE EXCEPTION 'You have reached the limit for this poll';
  END IF;

  INSERT INTO public.live_poll_votes (poll_id, voter_id, choice)
  VALUES (poll.id, vote_key, picked)
  ON CONFLICT (poll_id, voter_id) DO NOTHING;
  GET DIAGNOSTICS inserted = ROW_COUNT;

  IF inserted = 0 THEN
    SELECT v.choice INTO stored FROM public.live_poll_votes v
    WHERE v.poll_id = poll.id AND v.voter_id = vote_key;
    RETURN jsonb_build_object('status', 'duplicate', 'choice', stored, 'results', poll.results);
  END IF;

  UPDATE public.live_polls
  SET results = jsonb_set(results, ARRAY[picked], to_jsonb(coalesce((results->>picked)::int, 0) + 1)),
      participant_count = coalesce(participant_count, 0) + (CASE WHEN earlier = 0 THEN 1 ELSE 0 END)
  WHERE id = poll.id
  RETURNING results INTO poll.results;

  RETURN jsonb_build_object('status', 'recorded', 'choice', picked, 'results', poll.results);
END;
$function$;

REVOKE ALL ON FUNCTION public.record_poll_vote(text, text, text) FROM PUBLIC, anon, authenticated;

-- 3. What the audience page calls.
CREATE OR REPLACE FUNCTION public.cast_poll_vote(poll_code text, choice text, voter text)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT public.record_poll_vote(poll_code, choice, voter);
$function$;

REVOKE ALL ON FUNCTION public.cast_poll_vote(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cast_poll_vote(text, text, text) TO anon, authenticated, service_role;

-- 4. Older audience pages send no voter id: recognise the device by address and browser.
CREATE OR REPLACE FUNCTION public.increment_poll_vote(poll_code text, choice text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  h json := nullif(current_setting('request.headers', true), '')::json;
BEGIN
  PERFORM public.record_poll_vote(
    poll_code,
    choice,
    left('device:' || coalesce(h->>'x-forwarded-for', '') || '|' || coalesce(h->>'user-agent', ''), 500)
  );
END;
$function$;
COMMENT ON FUNCTION public.increment_poll_vote(text, text) IS 'DEPRECATED: replaced by cast_poll_vote';

-- 5. Version history times come from the server, so pruning always drops the oldest.
CREATE OR REPLACE FUNCTION public.stamp_project_version()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO ''
AS $function$
BEGIN
  NEW.created_at := clock_timestamp();
  RETURN NEW;
END;
$function$;

CREATE TRIGGER trg_stamp_project_version
BEFORE INSERT ON public.project_versions
FOR EACH ROW EXECUTE FUNCTION public.stamp_project_version();

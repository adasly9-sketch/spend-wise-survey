CREATE TABLE public.survey_submission_limits (
  ip_hash text PRIMARY KEY,
  submission_ids uuid[] NOT NULL DEFAULT '{}',
  CONSTRAINT survey_submission_limits_hash_format CHECK (ip_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT survey_submission_limits_max_three CHECK (cardinality(submission_ids) <= 3)
);
REVOKE ALL ON public.survey_submission_limits FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.survey_submission_limits TO service_role;
ALTER TABLE public.survey_submission_limits ENABLE ROW LEVEL SECURITY;
COMMENT ON TABLE public.survey_submission_limits IS 'Private anti-abuse ledger: keyed IP digest and at most three retry receipts; no raw IPs or research response IDs.';

GRANT SELECT, INSERT, UPDATE, DELETE ON public.survey_responses TO service_role;
REVOKE INSERT ON public.survey_responses FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS "Anyone can submit a response" ON public.survey_responses;

CREATE FUNCTION public.submit_limited_survey(p_ip_hash text, p_submission_id uuid, p_response jsonb)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  receipts uuid[];
BEGIN
  IF p_ip_hash IS NULL OR p_ip_hash !~ '^[0-9a-f]{64}$' OR p_submission_id IS NULL THEN
    RAISE EXCEPTION 'Invalid submission identifier';
  END IF;

  INSERT INTO public.survey_submission_limits (ip_hash)
  VALUES (p_ip_hash) ON CONFLICT (ip_hash) DO NOTHING;

  SELECT submission_ids INTO receipts
  FROM public.survey_submission_limits WHERE ip_hash = p_ip_hash FOR UPDATE;

  IF p_submission_id = ANY(receipts) THEN
    RETURN 'saved';
  END IF;
  IF cardinality(receipts) >= 3 THEN
    RETURN 'limit_reached';
  END IF;

  INSERT INTO public.survey_responses (age, gender, nationality, spend_range, career, email, answers, scores)
  VALUES (
    (p_response->>'age')::integer,
    p_response->>'gender',
    p_response->>'nationality',
    p_response->>'spend_range',
    p_response->>'career',
    p_response->>'email',
    p_response->'answers',
    p_response->'scores'
  );

  UPDATE public.survey_submission_limits
  SET submission_ids = array_append(receipts, p_submission_id)
  WHERE ip_hash = p_ip_hash;
  RETURN 'saved';
END;
$$;
REVOKE ALL ON FUNCTION public.submit_limited_survey(text, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_limited_survey(text, uuid, jsonb) TO service_role;
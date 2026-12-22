CREATE OR REPLACE FUNCTION public.save_game_result(
  p_client_match_id text,
  p_game_mode text,
  p_started_at timestamptz,
  p_completed_at timestamptz,
  p_duration_seconds integer,
  p_players jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_players jsonb := p_players;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to save match results.';
  END IF;
  IF p_game_mode IS DISTINCT FROM 'friends' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only local friend matches can use this save function.';
  END IF;

  IF jsonb_typeof(p_players) = 'array' THEN
    SELECT COALESCE(
      jsonb_agg(
        CASE
          WHEN jsonb_typeof(player.value -> 'user_id') = 'string'
            THEN jsonb_set(player.value, '{user_id}', to_jsonb(v_user_id::text), true)
          ELSE player.value
        END
        ORDER BY player.ordinality
      ),
      '[]'::jsonb
    )
    INTO v_players
    FROM jsonb_array_elements(p_players) WITH ORDINALITY AS player(value, ordinality);
  END IF;

  RETURN public.save_game_result_unverified_legacy(
    p_client_match_id,
    p_game_mode,
    p_started_at,
    p_completed_at,
    p_duration_seconds,
    v_players
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb)
  TO authenticated;

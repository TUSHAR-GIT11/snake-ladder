DROP FUNCTION IF EXISTS public.refund_room_creation(uuid);
DROP FUNCTION IF EXISTS public.spend_coins(text, uuid);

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
  v_game_id uuid;
  v_player_count integer;
  v_host_player_count integer;
  v_distinct_rank_count integer;
  v_min_rank integer;
  v_max_rank integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to save match results.';
  END IF;

  IF p_client_match_id IS NULL OR char_length(p_client_match_id) NOT BETWEEN 1 AND 128 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid client match ID.';
  END IF;
  IF p_game_mode IS NULL OR p_game_mode NOT IN ('friends', 'ai') THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid game mode.';
  END IF;
  IF p_started_at IS NULL
    OR p_completed_at IS NULL
    OR p_completed_at < p_started_at
    OR p_duration_seconds IS NULL
    OR p_duration_seconds < 0 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid match timing.';
  END IF;
  IF jsonb_typeof(p_players) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Player results must be an array.';
  END IF;

  v_player_count := jsonb_array_length(p_players);
  IF (p_game_mode = 'ai' AND v_player_count <> 2)
    OR (p_game_mode = 'friends' AND v_player_count NOT BETWEEN 2 AND 4) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid player count for this game mode.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_array_elements(p_players) AS player(value)
    WHERE jsonb_typeof(value) IS DISTINCT FROM 'object'
      OR jsonb_typeof(value -> 'player_name') IS DISTINCT FROM 'string'
      OR char_length(btrim(value ->> 'player_name')) NOT BETWEEN 1 AND 32
      OR (
        jsonb_typeof(value -> 'user_id') IS DISTINCT FROM 'null'
        AND jsonb_typeof(value -> 'user_id') IS DISTINCT FROM 'string'
      )
      OR (
        jsonb_typeof(value -> 'user_id') = 'string'
        AND value ->> 'user_id' IS DISTINCT FROM v_user_id::text
      )
      OR jsonb_typeof(value -> 'player_color') IS DISTINCT FROM 'string'
      OR (value ->> 'player_color') !~ '^#[0-9A-Fa-f]{6}$'
      OR jsonb_typeof(value -> 'final_position') IS DISTINCT FROM 'number'
      OR (value ->> 'final_position') !~ '^[0-9]+$'
      OR jsonb_typeof(value -> 'rank') IS DISTINCT FROM 'number'
      OR (value ->> 'rank') !~ '^[0-9]+$'
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid player result.';
  END IF;

  SELECT count(*) INTO v_host_player_count
  FROM jsonb_array_elements(p_players) AS player(value)
  WHERE value ->> 'user_id' = v_user_id::text;

  IF v_host_player_count <> 1 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Exactly one result must belong to the signed-in host.';
  END IF;

  SELECT count(DISTINCT (value ->> 'rank')::integer),
    min((value ->> 'rank')::integer),
    max((value ->> 'rank')::integer)
  INTO v_distinct_rank_count, v_min_rank, v_max_rank
  FROM jsonb_array_elements(p_players) AS player(value);

  IF v_distinct_rank_count <> v_player_count
    OR v_min_rank <> 1
    OR v_max_rank <> v_player_count
    OR EXISTS (
      SELECT 1
      FROM jsonb_array_elements(p_players) AS player(value)
      WHERE (value ->> 'rank')::integer NOT BETWEEN 1 AND v_player_count
        OR (value ->> 'final_position')::integer NOT BETWEEN 1 AND 100
        OR (
          (value ->> 'rank')::integer < v_player_count
          AND (value ->> 'final_position')::integer <> 100
        )
        OR (
          (value ->> 'rank')::integer = v_player_count
          AND (value ->> 'final_position')::integer >= 100
        )
    ) THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Results do not match the game ranking rules.';
  END IF;

  INSERT INTO public.games (
    client_match_id,
    game_mode,
    total_players,
    status,
    started_at,
    completed_at,
    duration_seconds,
    host_user_id
  )
  VALUES (
    p_client_match_id,
    p_game_mode,
    v_player_count,
    'completed',
    p_started_at,
    p_completed_at,
    p_duration_seconds,
    v_user_id
  )
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_game_id;

  IF v_game_id IS NULL THEN
    SELECT id INTO v_game_id
    FROM public.games
    WHERE host_user_id = v_user_id
      AND client_match_id = p_client_match_id;

    IF v_game_id IS NULL THEN
      RAISE EXCEPTION USING ERRCODE = '23505', MESSAGE = 'The game result could not be saved.';
    END IF;

    RETURN v_game_id;
  END IF;

  INSERT INTO public.game_players (
    game_id,
    user_id,
    player_name,
    player_color,
    final_position,
    rank
  )
  SELECT
    v_game_id,
    CASE
      WHEN jsonb_typeof(value -> 'user_id') = 'null' THEN NULL
      ELSE (value ->> 'user_id')::uuid
    END,
    btrim(value ->> 'player_name'),
    value ->> 'player_color',
    (value ->> 'final_position')::integer,
    (value ->> 'rank')::smallint
  FROM jsonb_array_elements(p_players) AS player(value)
  ORDER BY (value ->> 'rank')::integer;

  RETURN v_game_id;
END;
$function$;

DROP FUNCTION IF EXISTS public.award_game_coins(uuid);

REVOKE ALL ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb) TO authenticated;

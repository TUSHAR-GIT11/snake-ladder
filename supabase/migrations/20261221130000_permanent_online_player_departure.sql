ALTER TABLE public.coin_game_players
  ADD COLUMN IF NOT EXISTS left_at timestamptz;

CREATE INDEX IF NOT EXISTS coin_game_players_active_room_idx
  ON public.coin_game_players (room_id, seat)
  WHERE left_at IS NULL;

CREATE OR REPLACE FUNCTION public._coin_game_state(p_room_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT jsonb_build_object(
    'room_id', room.id,
    'room_code', room.room_code,
    'game_mode', room.game_mode,
    'status', room.status,
    'creator_user_id', room.creator_user_id,
    'player_limit', room.player_limit,
    'current_seat', room.current_seat,
    'turn_number', room.turn_number,
    'started_at', room.started_at,
    'completed_at', room.completed_at,
    'players', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'seat', player.seat,
        'user_id', player.user_id,
        'player_name', player.player_name,
        'player_color', player.player_color,
        'position', player.position,
        'placement_rank', player.placement_rank,
        'is_ai', player.is_ai,
        'left_at', player.left_at
      ) ORDER BY player.seat)
      FROM public.coin_game_players AS player
      WHERE player.room_id = room.id
    ), '[]'::jsonb),
    'recent_turns', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'turn_number', recent.turn_number,
        'player_seat', recent.player_seat,
        'dice_roll', recent.dice_roll,
        'from_position', recent.from_position,
        'to_position', recent.to_position,
        'created_at', recent.created_at
      ) ORDER BY recent.turn_number)
      FROM (
        SELECT turn_number, player_seat, dice_roll, from_position, to_position, created_at
        FROM public.coin_game_turns
        WHERE room_id = room.id
        ORDER BY turn_number DESC
        LIMIT 8
      ) AS recent
    ), '[]'::jsonb),
    'coin_reward', (
      SELECT jsonb_build_object(
        'amount', transaction.amount,
        'transaction_type', transaction.transaction_type,
        'reason', transaction.reason
      )
      FROM public.coin_transactions AS transaction
      WHERE room.history_game_id IS NOT NULL
        AND transaction.user_id = auth.uid()
        AND transaction.reference_id = room.history_game_id
        AND transaction.reason IN ('AI_WIN', 'AI_LOSS', 'ONLINE_RANK_1', 'ONLINE_RANK_2', 'ONLINE_RANK_3', 'ONLINE_RANK_4')
      LIMIT 1
    )
  )
  FROM public.coin_game_rooms AS room
  WHERE room.id = p_room_id;
$function$;

CREATE OR REPLACE FUNCTION public.abandon_coin_game(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to exit this game.';
  END IF;
  IF p_room_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A game room is required.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND
    OR v_room.game_mode <> 'ai'
    OR NOT public.is_coin_game_member(p_room_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this AI game.';
  END IF;

  IF v_room.status = 'active' THEN
    UPDATE public.coin_game_rooms
    SET status = 'cancelled',
        current_seat = NULL
    WHERE id = p_room_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public._apply_coin_game_turn(
  p_room_id uuid,
  p_action_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
  v_player public.coin_game_players%ROWTYPE;
  v_roll smallint;
  v_from_position smallint;
  v_to_position smallint;
  v_turn_number integer;
  v_rank smallint;
  v_active_count integer;
  v_finished_count integer;
  v_next_seat smallint;
BEGIN
  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id;

  IF NOT FOUND OR v_room.status <> 'active' OR v_room.current_seat IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This game is not active.';
  END IF;

  SELECT * INTO v_player
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND seat = v_room.current_seat;
  IF NOT FOUND OR v_player.left_at IS NOT NULL OR v_player.placement_rank IS NOT NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'The current turn is invalid.';
  END IF;

  v_roll := floor(random() * 6)::smallint + 1;
  v_from_position := v_player.position;
  v_to_position := v_from_position;

  IF v_from_position + v_roll <= 100 THEN
    v_to_position := (v_from_position + v_roll)::smallint;
    v_to_position := CASE v_to_position
      WHEN 99 THEN 54
      WHEN 95 THEN 72
      WHEN 89 THEN 68
      WHEN 74 THEN 53
      WHEN 62 THEN 19
      WHEN 46 THEN 25
      WHEN 16 THEN 6
      WHEN 2 THEN 38
      WHEN 7 THEN 14
      WHEN 15 THEN 26
      WHEN 31 THEN 52
      WHEN 44 THEN 64
      WHEN 67 THEN 88
      WHEN 78 THEN 97
      ELSE v_to_position
    END;
  END IF;

  SELECT count(*)::smallint + 1 INTO v_rank
  FROM public.coin_game_players
  WHERE room_id = p_room_id
    AND left_at IS NULL
    AND placement_rank IS NOT NULL;

  UPDATE public.coin_game_players
  SET position = v_to_position,
      placement_rank = CASE WHEN v_to_position = 100 THEN v_rank ELSE NULL END
  WHERE room_id = p_room_id AND seat = v_player.seat;

  v_turn_number := v_room.turn_number + 1;
  INSERT INTO public.coin_game_turns (
    room_id, turn_number, action_id, actor_user_id, player_seat,
    dice_roll, from_position, to_position
  )
  VALUES (
    p_room_id, v_turn_number, p_action_id, v_player.user_id, v_player.seat,
    v_roll, v_from_position, v_to_position
  );

  SELECT count(*) FILTER (WHERE left_at IS NULL),
         count(*) FILTER (WHERE left_at IS NULL AND placement_rank IS NOT NULL)
  INTO v_active_count, v_finished_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id;

  IF v_active_count = 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'No active players remain.';
  END IF;

  IF v_finished_count >= v_active_count - 1 THEN
    UPDATE public.coin_game_players
    SET placement_rank = v_active_count
    WHERE room_id = p_room_id
      AND left_at IS NULL
      AND placement_rank IS NULL;

    UPDATE public.coin_game_rooms
    SET status = 'completed',
        turn_number = v_turn_number,
        completed_at = now(),
        current_seat = NULL
    WHERE id = p_room_id;
    RETURN true;
  END IF;

  SELECT seat INTO v_next_seat
  FROM public.coin_game_players
  WHERE room_id = p_room_id
    AND left_at IS NULL
    AND placement_rank IS NULL
    AND seat > v_player.seat
  ORDER BY seat
  LIMIT 1;

  IF v_next_seat IS NULL THEN
    SELECT seat INTO v_next_seat
    FROM public.coin_game_players
    WHERE room_id = p_room_id
      AND left_at IS NULL
      AND placement_rank IS NULL
    ORDER BY seat
    LIMIT 1;
  END IF;

  UPDATE public.coin_game_rooms
  SET current_seat = v_next_seat,
      turn_number = v_turn_number
  WHERE id = p_room_id;

  RETURN false;
END;
$function$;

CREATE OR REPLACE FUNCTION public._settle_coin_game(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
  v_game_id uuid;
  v_client_match_id text;
  v_player record;
  v_amount integer;
  v_reason text;
  v_balance bigint;
  v_active_count integer;
BEGIN
  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id;

  IF NOT FOUND OR v_room.status <> 'completed' OR v_room.history_game_id IS NOT NULL THEN
    RETURN;
  END IF;

  SELECT count(*) INTO v_active_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND left_at IS NULL;

  IF v_active_count = 0 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'A completed game must have an active winner.';
  END IF;

  WITH departed_ranks AS (
    SELECT
      seat,
      (v_active_count + row_number() OVER (ORDER BY left_at, seat))::smallint AS placement_rank
    FROM public.coin_game_players
    WHERE room_id = p_room_id AND left_at IS NOT NULL
  )
  UPDATE public.coin_game_players AS player
  SET placement_rank = departed_ranks.placement_rank
  FROM departed_ranks
  WHERE player.room_id = p_room_id
    AND player.seat = departed_ranks.seat;

  v_client_match_id := 'server:' || gen_random_uuid()::text;

  INSERT INTO public.games (
    client_match_id, game_mode, total_players, status,
    started_at, completed_at, duration_seconds, host_user_id
  )
  VALUES (
    v_client_match_id,
    CASE WHEN v_room.game_mode = 'ai' THEN 'ai' ELSE 'online' END,
    v_room.player_limit,
    'COMPLETED',
    v_room.started_at,
    v_room.completed_at,
    greatest(0, floor(extract(epoch FROM (v_room.completed_at - v_room.started_at)))::integer),
    v_room.creator_user_id
  )
  RETURNING id INTO v_game_id;

  INSERT INTO public.game_players (
    game_id, user_id, player_name, player_color, final_position, rank
  )
  SELECT
    v_game_id, user_id, player_name, player_color, position, placement_rank
  FROM public.coin_game_players
  WHERE room_id = p_room_id
  ORDER BY placement_rank;

  UPDATE public.coin_game_rooms
  SET history_game_id = v_game_id
  WHERE id = p_room_id;

  IF v_room.game_mode = 'ai' THEN
    SELECT placement_rank INTO v_player
    FROM public.coin_game_players
    WHERE room_id = p_room_id AND user_id = v_room.creator_user_id;

    IF v_player.placement_rank = 1 THEN
      v_amount := 150;
      v_reason := 'AI_WIN';
    ELSE
      v_amount := 50;
      v_reason := 'AI_LOSS';
    END IF;

    SELECT balance INTO v_balance
    FROM public.user_wallets
    WHERE user_id = v_room.creator_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Your coin wallet is unavailable.';
    END IF;

    IF v_reason = 'AI_LOSS' AND v_balance < v_amount THEN
      RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Insufficient balance to settle AI loss.';
    END IF;

    UPDATE public.user_wallets
    SET balance = balance + CASE WHEN v_reason = 'AI_LOSS' THEN -v_amount ELSE v_amount END,
        updated_at = now()
    WHERE user_id = v_room.creator_user_id;

    INSERT INTO public.coin_transactions (user_id, amount, transaction_type, reason, reference_id)
    VALUES (
      v_room.creator_user_id,
      v_amount,
      CASE WHEN v_reason = 'AI_LOSS' THEN 'SPEND' ELSE 'EARN' END,
      v_reason,
      v_game_id
    );
  ELSE
    FOR v_player IN
      SELECT user_id, placement_rank
      FROM public.coin_game_players
      WHERE room_id = p_room_id AND left_at IS NULL
      ORDER BY user_id
    LOOP
      v_amount := CASE v_room.player_limit
        WHEN 2 THEN CASE v_player.placement_rank WHEN 1 THEN 200 WHEN 2 THEN 50 END
        WHEN 3 THEN CASE v_player.placement_rank WHEN 1 THEN 200 WHEN 2 THEN 100 WHEN 3 THEN 25 END
        WHEN 4 THEN CASE v_player.placement_rank WHEN 1 THEN 200 WHEN 2 THEN 100 WHEN 3 THEN 50 WHEN 4 THEN 25 END
      END;
      v_reason := 'ONLINE_RANK_' || v_player.placement_rank::text;

      UPDATE public.user_wallets
      SET balance = balance + v_amount,
          updated_at = now()
      WHERE user_id = v_player.user_id;

      IF NOT FOUND THEN
        RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'A room player wallet is unavailable.';
      END IF;

      INSERT INTO public.coin_transactions (user_id, amount, transaction_type, reason, reference_id)
      VALUES (v_player.user_id, v_amount, 'EARN', v_reason, v_game_id);
    END LOOP;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.leave_active_online_match(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
  v_player public.coin_game_players%ROWTYPE;
  v_ranked_seats smallint[];
  v_seat smallint;
  v_rank smallint := 0;
  v_active_count integer;
  v_finished_count integer;
  v_next_seat smallint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to leave this match.';
  END IF;
  IF p_room_id IS NULL OR NOT public.is_coin_game_member(p_room_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this match.';
  END IF;

  PERFORM wallet.user_id
  FROM public.user_wallets AS wallet
  JOIN public.coin_game_players AS participant
    ON participant.user_id = wallet.user_id
  WHERE participant.room_id = p_room_id
  ORDER BY wallet.user_id
  FOR UPDATE OF wallet;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.game_mode <> 'online' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'This is not an online match.';
  END IF;

  SELECT * INTO v_player
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a player in this match.';
  END IF;
  IF v_player.left_at IS NOT NULL THEN
    RETURN;
  END IF;
  IF v_room.status <> 'active' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This online match is not active.';
  END IF;

  UPDATE public.coin_game_players
  SET left_at = now(),
      placement_rank = NULL
  WHERE room_id = p_room_id AND seat = v_player.seat;

  SELECT array_agg(seat ORDER BY placement_rank, seat)
  INTO v_ranked_seats
  FROM public.coin_game_players
  WHERE room_id = p_room_id
    AND left_at IS NULL
    AND placement_rank IS NOT NULL;

  UPDATE public.coin_game_players
  SET placement_rank = NULL
  WHERE room_id = p_room_id
    AND left_at IS NULL
    AND placement_rank IS NOT NULL;

  FOREACH v_seat IN ARRAY COALESCE(v_ranked_seats, ARRAY[]::smallint[])
  LOOP
    v_rank := v_rank + 1;
    UPDATE public.coin_game_players
    SET placement_rank = v_rank
    WHERE room_id = p_room_id AND seat = v_seat;
  END LOOP;

  SELECT count(*) FILTER (WHERE left_at IS NULL),
         count(*) FILTER (WHERE left_at IS NULL AND placement_rank IS NOT NULL)
  INTO v_active_count, v_finished_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id;

  IF v_active_count = 0 THEN
    UPDATE public.coin_game_rooms
    SET status = 'cancelled',
        current_seat = NULL
    WHERE id = p_room_id;
    RETURN;
  END IF;

  IF v_active_count = 1 OR v_finished_count >= v_active_count - 1 THEN
    UPDATE public.coin_game_players
    SET placement_rank = v_active_count
    WHERE room_id = p_room_id
      AND left_at IS NULL
      AND placement_rank IS NULL;

    UPDATE public.coin_game_rooms
    SET status = 'completed',
        completed_at = now(),
        current_seat = NULL
    WHERE id = p_room_id;

    PERFORM public._settle_coin_game(p_room_id);
    RETURN;
  END IF;

  IF v_room.current_seat = v_player.seat OR v_room.current_seat IS NULL THEN
    SELECT seat INTO v_next_seat
    FROM public.coin_game_players
    WHERE room_id = p_room_id
      AND left_at IS NULL
      AND placement_rank IS NULL
      AND seat > v_player.seat
    ORDER BY seat
    LIMIT 1;

    IF v_next_seat IS NULL THEN
      SELECT seat INTO v_next_seat
      FROM public.coin_game_players
      WHERE room_id = p_room_id
        AND left_at IS NULL
        AND placement_rank IS NULL
      ORDER BY seat
      LIMIT 1;
    END IF;

    UPDATE public.coin_game_rooms
    SET current_seat = v_next_seat
    WHERE id = p_room_id;
  END IF;
END;
$function$;

CREATE OR REPLACE FUNCTION public.roll_coin_game(
  p_room_id uuid,
  p_action_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
  v_player public.coin_game_players%ROWTYPE;
  v_completed boolean;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to roll.';
  END IF;
  IF p_room_id IS NULL OR p_action_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A room and action ID are required.';
  END IF;
  IF NOT public.is_coin_game_member(p_room_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this game.';
  END IF;

  PERFORM wallet.user_id
  FROM public.user_wallets AS wallet
  JOIN public.coin_game_players AS participant ON participant.user_id = wallet.user_id
  WHERE participant.room_id = p_room_id
  ORDER BY wallet.user_id
  FOR UPDATE OF wallet;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF EXISTS (
    SELECT 1 FROM public.coin_game_turns
    WHERE room_id = p_room_id AND action_id = p_action_id
  ) THEN
    RETURN public._coin_game_state(p_room_id);
  END IF;

  IF v_room.status <> 'active' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This game is not active.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.coin_game_players
    WHERE room_id = p_room_id
      AND user_id = v_user_id
      AND left_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You have left this match.';
  END IF;

  SELECT * INTO v_player
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND seat = v_room.current_seat;

  IF NOT FOUND
    OR v_player.is_ai
    OR v_player.left_at IS NOT NULL
    OR v_player.user_id IS DISTINCT FROM v_user_id THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'It is not your turn.';
  END IF;

  v_completed := public._apply_coin_game_turn(p_room_id, p_action_id);

  WHILE NOT v_completed AND v_room.game_mode = 'ai' LOOP
    SELECT room.* INTO v_room
    FROM public.coin_game_rooms AS room
    WHERE room.id = p_room_id;
    IF v_room.status <> 'active' THEN
      EXIT;
    END IF;

    SELECT * INTO v_player
    FROM public.coin_game_players
    WHERE room_id = p_room_id
      AND seat = v_room.current_seat
      AND left_at IS NULL;
    IF NOT FOUND OR NOT v_player.is_ai THEN
      EXIT;
    END IF;

    v_completed := public._apply_coin_game_turn(p_room_id, gen_random_uuid());
  END LOOP;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id;

  IF v_room.status = 'completed' THEN
    PERFORM public._settle_coin_game(p_room_id);
  END IF;

  RETURN public._coin_game_state(p_room_id);
END;
$function$;

REVOKE ALL ON FUNCTION public._coin_game_state(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._apply_coin_game_turn(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._settle_coin_game(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.abandon_coin_game(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.abandon_coin_game(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.leave_active_online_match(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_active_online_match(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.roll_coin_game(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.roll_coin_game(uuid, uuid) TO authenticated;

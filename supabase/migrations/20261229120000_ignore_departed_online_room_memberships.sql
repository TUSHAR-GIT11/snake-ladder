CREATE OR REPLACE FUNCTION public.join_online_room(p_room_code text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
  v_player_name text;
  v_seat smallint;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to join a room.';
  END IF;
  IF p_room_code IS NULL OR char_length(btrim(p_room_code)) <> 10 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid room code.';
  END IF;

  -- Serialize membership changes for this user. This keeps the active-room
  -- check effective when two join requests arrive at the same time.
  PERFORM 1
  FROM public.user_wallets
  WHERE user_id = v_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Your coin wallet is unavailable.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE room_code = upper(btrim(p_room_code))
  FOR UPDATE;

  IF NOT FOUND OR v_room.game_mode <> 'online' THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Room not found.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players
    WHERE room_id = v_room.id
      AND user_id = v_user_id
      AND left_at IS NULL
  ) THEN
    RETURN v_room.id;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players
    WHERE room_id = v_room.id
      AND user_id = v_user_id
      AND left_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'You already left this room.';
  END IF;

  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This room is no longer accepting players.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players AS player
    JOIN public.coin_game_rooms AS room ON room.id = player.room_id
    WHERE player.user_id = v_user_id
      AND player.left_at IS NULL
      AND room.status IN ('waiting', 'active')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Leave your current room before joining another.';
  END IF;

  SELECT candidate.seat::smallint INTO v_seat
  FROM generate_series(1, v_room.player_limit) AS candidate(seat)
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.coin_game_players AS player
    WHERE player.room_id = v_room.id
      AND player.seat = candidate.seat
  )
  ORDER BY candidate.seat
  LIMIT 1;
  IF v_seat IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This room is full.';
  END IF;

  v_player_name := left(COALESCE(
    NULLIF(btrim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(auth.jwt() ->> 'email', 'Player'), '@', 1), ''),
    'Player'
  ), 32);

  INSERT INTO public.coin_game_players (room_id, seat, user_id, player_name, player_color)
  VALUES (
    v_room.id,
    v_seat,
    v_user_id,
    v_player_name,
    CASE v_seat
      WHEN 2 THEN '#6BC7B4'
      WHEN 3 THEN '#F28B72'
      ELSE '#9D9CF6'
    END
  );

  RETURN v_room.id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.create_online_room(
  p_request_id uuid,
  p_player_limit smallint
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_balance bigint;
  v_room_id uuid;
  v_room_code text;
  v_player_name text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to create a room.';
  END IF;
  IF p_request_id IS NULL OR p_player_limit IS NULL OR p_player_limit NOT BETWEEN 2 AND 4 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid room request.';
  END IF;

  -- Wallet row locking serializes create and join requests for this user.
  SELECT balance INTO v_balance
  FROM public.user_wallets
  WHERE user_id = v_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Your coin wallet is unavailable.';
  END IF;

  SELECT id INTO v_room_id
  FROM public.coin_game_rooms
  WHERE creator_user_id = v_user_id
    AND request_id = p_request_id;
  IF FOUND THEN
    RETURN v_room_id;
  END IF;

  SELECT id INTO v_room_id
  FROM public.coin_game_rooms
  WHERE creator_user_id = v_user_id
    AND game_mode = 'online'
    AND status = 'waiting';
  IF FOUND THEN
    RETURN v_room_id;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players AS player
    JOIN public.coin_game_rooms AS room ON room.id = player.room_id
    WHERE player.user_id = v_user_id
      AND player.left_at IS NULL
      AND room.status IN ('waiting', 'active')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Finish or leave your current room first.';
  END IF;
  IF v_balance < 30 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Creating a room costs 30 coins.';
  END IF;

  LOOP
    v_room_code := substr(upper(replace(gen_random_uuid()::text, '-', '')), 1, 10);
    EXIT WHEN NOT EXISTS (
      SELECT 1 FROM public.coin_game_rooms WHERE room_code = v_room_code
    );
  END LOOP;

  v_player_name := left(COALESCE(
    NULLIF(btrim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(auth.jwt() ->> 'email', 'Player'), '@', 1), ''),
    'Player'
  ), 32);

  INSERT INTO public.coin_game_rooms (
    room_code, game_mode, creator_user_id, player_limit, status, current_seat, request_id
  )
  VALUES (v_room_code, 'online', v_user_id, p_player_limit, 'waiting', 1, p_request_id)
  RETURNING id INTO v_room_id;

  UPDATE public.user_wallets
  SET balance = balance - 30,
      updated_at = now()
  WHERE user_id = v_user_id;

  INSERT INTO public.coin_transactions (user_id, amount, transaction_type, reason, reference_id)
  VALUES (v_user_id, 30, 'SPEND', 'ROOM_CREATE', v_room_id);

  INSERT INTO public.coin_game_players (room_id, seat, user_id, player_name, player_color)
  VALUES (v_room_id, 1, v_user_id, v_player_name, '#F4C76B');

  RETURN v_room_id;
END;
$function$;

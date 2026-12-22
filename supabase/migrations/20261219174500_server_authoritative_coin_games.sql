CREATE TABLE public.coin_game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text UNIQUE,
  game_mode text NOT NULL CHECK (game_mode IN ('ai', 'online')),
  creator_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  player_limit smallint NOT NULL CHECK (player_limit BETWEEN 2 AND 4),
  status text NOT NULL CHECK (status IN ('waiting', 'active', 'completed', 'cancelled')),
  current_seat smallint,
  turn_number integer NOT NULL DEFAULT 0 CHECK (turn_number >= 0),
  request_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  history_game_id uuid REFERENCES public.games(id),
  UNIQUE (creator_user_id, request_id),
  CHECK (
    (game_mode = 'ai' AND room_code IS NULL AND player_limit = 2)
    OR (game_mode = 'online' AND room_code IS NOT NULL)
  )
);

CREATE TABLE public.coin_game_players (
  room_id uuid NOT NULL REFERENCES public.coin_game_rooms(id) ON DELETE CASCADE,
  seat smallint NOT NULL CHECK (seat BETWEEN 1 AND 4),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  player_name text NOT NULL CHECK (char_length(btrim(player_name)) BETWEEN 1 AND 32),
  player_color text NOT NULL CHECK (player_color ~ '^#[0-9A-Fa-f]{6}$'),
  position smallint NOT NULL DEFAULT 1 CHECK (position BETWEEN 1 AND 100),
  placement_rank smallint CHECK (placement_rank BETWEEN 1 AND 4),
  is_ai boolean NOT NULL DEFAULT false,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, seat),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, placement_rank),
  CHECK ((is_ai AND user_id IS NULL) OR (NOT is_ai AND user_id IS NOT NULL))
);

CREATE TABLE public.coin_game_turns (
  room_id uuid NOT NULL REFERENCES public.coin_game_rooms(id) ON DELETE CASCADE,
  turn_number integer NOT NULL CHECK (turn_number > 0),
  action_id uuid NOT NULL,
  actor_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  player_seat smallint NOT NULL,
  dice_roll smallint NOT NULL CHECK (dice_roll BETWEEN 1 AND 6),
  from_position smallint NOT NULL CHECK (from_position BETWEEN 1 AND 100),
  to_position smallint NOT NULL CHECK (to_position BETWEEN 1 AND 100),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (room_id, turn_number),
  UNIQUE (room_id, action_id),
  FOREIGN KEY (room_id, player_seat)
    REFERENCES public.coin_game_players(room_id, seat) ON DELETE CASCADE
);

CREATE INDEX coin_game_players_user_room_idx
  ON public.coin_game_players (user_id, room_id)
  WHERE user_id IS NOT NULL;
CREATE INDEX coin_game_rooms_status_created_idx
  ON public.coin_game_rooms (status, created_at);

-- Preserve existing game modes while allowing online server matches in history.
DO $block$
DECLARE
  v_constraint record;
  v_game_mode_attnum smallint;
BEGIN
  SELECT attnum INTO v_game_mode_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.games'::regclass
    AND attname = 'game_mode'
    AND NOT attisdropped;

  FOR v_constraint IN
    SELECT constraint_row.conname
    FROM pg_constraint AS constraint_row
    WHERE constraint_row.conrelid = 'public.games'::regclass
      AND constraint_row.contype = 'c'
      AND constraint_row.conkey = ARRAY[v_game_mode_attnum]::smallint[]
      AND pg_get_constraintdef(constraint_row.oid) ~* '(^|[ (])game_mode([ )]|$)'
      AND pg_get_constraintdef(constraint_row.oid) ~* 'ai'
      AND pg_get_constraintdef(constraint_row.oid) ~* 'friends'
  LOOP
    EXECUTE format('ALTER TABLE public.games DROP CONSTRAINT %I', v_constraint.conname);
  END LOOP;

  UPDATE public.games
  SET game_mode = lower(game_mode)
  WHERE upper(game_mode) IN ('AI', 'FRIENDS');

  ALTER TABLE public.games
    ADD CONSTRAINT games_game_mode_check
    CHECK (game_mode IN ('ai', 'friends', 'online'));
END;
$block$;

-- Wallet balance changes are delivered through Supabase Realtime when the
-- standard Supabase publication is available. The client also refreshes after
-- settling a server game, so balance correctness does not depend on Realtime.
DO $block$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
    AND NOT EXISTS (
      SELECT 1
      FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime'
        AND schemaname = 'public'
        AND tablename = 'user_wallets'
    ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.user_wallets;
  END IF;
END;
$block$;

ALTER TABLE public.coin_game_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_game_turns ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_coin_game_member(p_room_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.coin_game_players
    WHERE room_id = p_room_id
      AND user_id = auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.is_coin_game_member(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_coin_game_member(uuid) TO authenticated;

CREATE POLICY coin_game_rooms_member_read
  ON public.coin_game_rooms FOR SELECT TO authenticated
  USING (public.is_coin_game_member(id));
CREATE POLICY coin_game_players_member_read
  ON public.coin_game_players FOR SELECT TO authenticated
  USING (public.is_coin_game_member(room_id));
CREATE POLICY coin_game_turns_member_read
  ON public.coin_game_turns FOR SELECT TO authenticated
  USING (public.is_coin_game_member(room_id));

REVOKE ALL ON public.coin_game_rooms, public.coin_game_players, public.coin_game_turns
  FROM anon, authenticated;
GRANT SELECT ON public.coin_game_rooms, public.coin_game_players, public.coin_game_turns
  TO authenticated;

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
        'is_ai', player.is_ai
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

REVOKE ALL ON FUNCTION public._coin_game_state(uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_coin_game_state(p_room_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_coin_game_member(p_room_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this game.';
  END IF;

  RETURN public._coin_game_state(p_room_id);
END;
$function$;

CREATE OR REPLACE FUNCTION public.start_ai_game(p_request_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_balance bigint;
  v_room_id uuid;
  v_player_name text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to start an AI game.';
  END IF;
  IF p_request_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A request ID is required.';
  END IF;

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
    AND game_mode = 'ai'
    AND status = 'active';
  IF FOUND THEN
    RETURN v_room_id;
  END IF;

  IF v_balance < 50 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'You need at least 50 coins to start an AI game.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players AS player
    JOIN public.coin_game_rooms AS room ON room.id = player.room_id
    WHERE player.user_id = v_user_id
      AND room.status IN ('waiting', 'active')
  ) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Finish or leave your current room first.';
  END IF;

  v_player_name := left(COALESCE(
    NULLIF(btrim(auth.jwt() -> 'user_metadata' ->> 'full_name'), ''),
    NULLIF(split_part(COALESCE(auth.jwt() ->> 'email', 'Player'), '@', 1), ''),
    'Player'
  ), 32);

  INSERT INTO public.coin_game_rooms (
    game_mode, creator_user_id, player_limit, status, current_seat, request_id, started_at
  )
  VALUES ('ai', v_user_id, 2, 'active', 1, p_request_id, now())
  RETURNING id INTO v_room_id;

  INSERT INTO public.coin_game_players (room_id, seat, user_id, player_name, player_color)
  VALUES (v_room_id, 1, v_user_id, v_player_name, '#F4C76B');
  INSERT INTO public.coin_game_players (
    room_id, seat, user_id, player_name, player_color, is_ai
  )
  VALUES (v_room_id, 2, NULL, 'AI', '#6BC7B4', true);

  RETURN v_room_id;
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

CREATE OR REPLACE FUNCTION public.set_online_room_player_limit(
  p_room_id uuid,
  p_player_limit smallint
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
  v_player_count integer;
BEGIN
  IF auth.uid() IS NULL OR p_player_limit IS NULL OR p_player_limit NOT BETWEEN 2 AND 4 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid room size.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.creator_user_id IS DISTINCT FROM auth.uid()
    OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the room host can change a waiting room.';
  END IF;

  SELECT count(*) INTO v_player_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id;

  IF p_player_limit < v_player_count THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Room size cannot be less than the joined player count.';
  END IF;

  UPDATE public.coin_game_rooms
  SET player_limit = p_player_limit
  WHERE id = p_room_id;
END;
$function$;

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
    WHERE room_id = v_room.id AND user_id = v_user_id
  ) THEN
    RETURN v_room.id;
  END IF;

  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'This room is no longer accepting players.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.coin_game_players AS player
    JOIN public.coin_game_rooms AS room ON room.id = player.room_id
    WHERE player.user_id = v_user_id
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

CREATE OR REPLACE FUNCTION public.start_online_room(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
  v_player_count integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to start a room.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.creator_user_id IS DISTINCT FROM auth.uid()
    OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the host can start a waiting room.';
  END IF;

  SELECT count(*) INTO v_player_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id;
  IF v_player_count <> v_room.player_limit THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Wait until all room seats are filled.';
  END IF;

  UPDATE public.coin_game_rooms
  SET status = 'active',
      current_seat = 1,
      turn_number = 0,
      started_at = now()
  WHERE id = p_room_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.cancel_online_room(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to cancel a room.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.creator_user_id IS DISTINCT FROM auth.uid()
    OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the host can cancel a waiting room.';
  END IF;

  UPDATE public.coin_game_rooms
  SET status = 'cancelled'
  WHERE id = p_room_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.leave_online_room(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_room public.coin_game_rooms%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to leave a room.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting'
    OR v_room.creator_user_id = auth.uid() THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only a non-host player can leave a waiting room.';
  END IF;

  DELETE FROM public.coin_game_players
  WHERE room_id = p_room_id AND user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this room.';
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
  IF NOT FOUND OR v_player.placement_rank IS NOT NULL THEN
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
  WHERE room_id = p_room_id AND placement_rank IS NOT NULL;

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

  SELECT count(*) INTO v_finished_count
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND placement_rank IS NOT NULL;

  IF v_finished_count >= v_room.player_limit - 1 THEN
    UPDATE public.coin_game_players
    SET placement_rank = v_room.player_limit
    WHERE room_id = p_room_id AND placement_rank IS NULL;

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
    AND placement_rank IS NULL
    AND seat > v_player.seat
  ORDER BY seat
  LIMIT 1;

  IF v_next_seat IS NULL THEN
    SELECT seat INTO v_next_seat
    FROM public.coin_game_players
    WHERE room_id = p_room_id AND placement_rank IS NULL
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
BEGIN
  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id;

  IF NOT FOUND OR v_room.status <> 'completed' OR v_room.history_game_id IS NOT NULL THEN
    RETURN;
  END IF;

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
      WHERE room_id = p_room_id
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

  SELECT * INTO v_player
  FROM public.coin_game_players
  WHERE room_id = p_room_id AND seat = v_room.current_seat;

  IF NOT FOUND OR v_player.is_ai OR v_player.user_id IS DISTINCT FROM v_user_id THEN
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
    WHERE room_id = p_room_id AND seat = v_room.current_seat;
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

CREATE OR REPLACE FUNCTION public.award_game_coins(p_game_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT 0;
$function$;

REVOKE ALL ON FUNCTION public._apply_coin_game_turn(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._settle_coin_game(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.award_game_coins(uuid) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.get_coin_game_state(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_coin_game_state(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.start_ai_game(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_ai_game(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.create_online_room(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_online_room(uuid, smallint) TO authenticated;
REVOKE ALL ON FUNCTION public.set_online_room_player_limit(uuid, smallint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_online_room_player_limit(uuid, smallint) TO authenticated;
REVOKE ALL ON FUNCTION public.join_online_room(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.join_online_room(text) TO authenticated;
REVOKE ALL ON FUNCTION public.start_online_room(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_online_room(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.cancel_online_room(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_online_room(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.leave_online_room(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_online_room(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.roll_coin_game(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.roll_coin_game(uuid, uuid) TO authenticated;

ALTER FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb)
  RENAME TO save_game_result_unverified_legacy;
REVOKE ALL ON FUNCTION public.save_game_result_unverified_legacy(text, text, timestamptz, timestamptz, integer, jsonb)
  FROM PUBLIC, anon, authenticated;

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
BEGIN
  IF p_game_mode IS DISTINCT FROM 'friends' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'AI results must be recorded by the server game engine.';
  END IF;

  RETURN public.save_game_result_unverified_legacy(
    p_client_match_id,
    p_game_mode,
    p_started_at,
    p_completed_at,
    p_duration_seconds,
    p_players
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_game_result(text, text, timestamptz, timestamptz, integer, jsonb)
  TO authenticated;

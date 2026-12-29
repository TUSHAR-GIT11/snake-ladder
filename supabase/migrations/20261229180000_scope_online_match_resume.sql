CREATE OR REPLACE FUNCTION public.get_active_online_room()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
  v_other_player_count integer;
  v_room_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to resume an online match.';
  END IF;

  -- Serialize this cleanup with room creation and joining for the same user.
  PERFORM 1
  FROM public.user_wallets AS wallet
  WHERE wallet.user_id = v_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Your coin wallet is unavailable.';
  END IF;

  -- A room with no other active human members is no longer resumable. Retire
  -- it so the signed-in player can create or join another room immediately.
  FOR v_room IN
    SELECT room.*
    FROM public.coin_game_rooms AS room
    JOIN public.coin_game_players AS player ON player.room_id = room.id
    WHERE player.user_id = v_user_id
      AND player.left_at IS NULL
      AND room.game_mode = 'online'
      AND room.status IN ('waiting', 'active')
    ORDER BY COALESCE(room.started_at, room.created_at) DESC, room.id DESC
    FOR UPDATE OF room
  LOOP
    SELECT count(*) INTO v_other_player_count
    FROM public.coin_game_players AS other_player
    WHERE other_player.room_id = v_room.id
      AND other_player.user_id IS DISTINCT FROM v_user_id
      AND other_player.left_at IS NULL
      AND NOT other_player.is_ai;

    IF v_other_player_count = 0 THEN
      UPDATE public.coin_game_rooms
      SET status = 'cancelled',
          current_seat = NULL
      WHERE id = v_room.id;

      UPDATE public.coin_game_players
      SET left_at = now()
      WHERE room_id = v_room.id
        AND user_id = v_user_id
        AND left_at IS NULL;
    END IF;
  END LOOP;

  SELECT room.id INTO v_room_id
  FROM public.coin_game_rooms AS room
  JOIN public.coin_game_players AS player ON player.room_id = room.id
  WHERE player.user_id = v_user_id
    AND player.left_at IS NULL
    AND room.game_mode = 'online'
    AND room.status IN ('waiting', 'active')
    AND EXISTS (
      SELECT 1
      FROM public.coin_game_players AS other_player
      WHERE other_player.room_id = room.id
        AND other_player.user_id IS DISTINCT FROM v_user_id
        AND other_player.left_at IS NULL
        AND NOT other_player.is_ai
    )
  ORDER BY COALESCE(room.started_at, room.created_at) DESC, room.id DESC
  LIMIT 1;

  RETURN v_room_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_active_online_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_online_room() TO authenticated;

CREATE OR REPLACE FUNCTION public.leave_online_room(p_room_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to leave a room.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND
    OR v_room.game_mode <> 'online'
    OR v_room.status <> 'waiting'
    OR v_room.creator_user_id = v_user_id
    OR EXISTS (
      SELECT 1
      FROM public.coin_game_players AS host_player
      WHERE host_player.room_id = p_room_id
        AND host_player.seat = 1
        AND host_player.user_id = v_user_id
        AND host_player.left_at IS NULL
        AND NOT host_player.is_ai
    ) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only a non-host player can leave a waiting room.';
  END IF;

  DELETE FROM public.coin_game_players
  WHERE room_id = p_room_id
    AND user_id = v_user_id
    AND left_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this room.';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.leave_online_room(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leave_online_room(uuid) TO authenticated;

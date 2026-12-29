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
  v_user_id uuid := auth.uid();
  v_room public.coin_game_rooms%ROWTYPE;
  v_player_count integer;
BEGIN
  IF v_user_id IS NULL OR p_player_limit IS NULL OR p_player_limit NOT BETWEEN 2 AND 4 THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid room size.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the room host can change a waiting room.';
  END IF;

  -- Seat 1 is assigned by create_online_room and cannot be taken by joiners.
  -- Keep creator_user_id as a compatibility check, while allowing the
  -- canonical host membership to authorize legacy rooms with stale creator data.
  IF v_room.creator_user_id IS DISTINCT FROM v_user_id
    AND NOT EXISTS (
      SELECT 1
      FROM public.coin_game_players AS host_player
      WHERE host_player.room_id = p_room_id
        AND host_player.seat = 1
        AND host_player.user_id = v_user_id
        AND host_player.left_at IS NULL
        AND NOT host_player.is_ai
    ) THEN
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

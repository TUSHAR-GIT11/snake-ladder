CREATE OR REPLACE FUNCTION public.cancel_online_room(p_room_id uuid)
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
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to cancel a room.';
  END IF;

  SELECT * INTO v_room
  FROM public.coin_game_rooms
  WHERE id = p_room_id
  FOR UPDATE;

  IF NOT FOUND OR v_room.game_mode <> 'online' OR v_room.status <> 'waiting' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the host can cancel a waiting room.';
  END IF;

  -- Use the same verified host identity as set_online_room_player_limit.
  -- Seat 1 is assigned by create_online_room and cannot be taken by joiners.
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
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the host can cancel a waiting room.';
  END IF;

  UPDATE public.coin_game_rooms
  SET status = 'cancelled'
  WHERE id = p_room_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_online_room(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_online_room(uuid) TO authenticated;

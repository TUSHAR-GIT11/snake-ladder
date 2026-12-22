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

  IF NOT FOUND OR NOT public.is_coin_game_member(p_room_id) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'You are not a member of this game.';
  END IF;

  IF v_room.status = 'active' THEN
    UPDATE public.coin_game_rooms
    SET status = 'cancelled',
        current_seat = NULL
    WHERE id = p_room_id;
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.abandon_coin_game(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.abandon_coin_game(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_active_online_room()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to resume an online match.';
  END IF;

  SELECT room.id INTO v_room_id
  FROM public.coin_game_rooms AS room
  JOIN public.coin_game_players AS player ON player.room_id = room.id
  WHERE player.user_id = v_user_id
    AND player.left_at IS NULL
    AND room.game_mode = 'online'
    AND room.status IN ('waiting', 'active')
  ORDER BY COALESCE(room.started_at, room.created_at) DESC, room.id DESC
  LIMIT 1;

  RETURN v_room_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_active_online_room() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_online_room() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_active_ai_game()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_room_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to find an active AI game.';
  END IF;

  SELECT room.id INTO v_room_id
  FROM public.coin_game_rooms AS room
  WHERE room.creator_user_id = v_user_id
    AND room.game_mode = 'ai'
    AND room.status = 'active'
    AND EXISTS (
      SELECT 1 FROM public.coin_game_players AS player
      WHERE player.room_id = room.id
        AND player.user_id = v_user_id
        AND player.left_at IS NULL
    )
  ORDER BY room.started_at DESC
  LIMIT 1;

  RETURN v_room_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_active_ai_game() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_active_ai_game() TO authenticated;

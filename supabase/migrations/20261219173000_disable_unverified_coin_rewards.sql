CREATE OR REPLACE FUNCTION public.award_game_coins(p_game_id uuid)
RETURNS integer
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT 0;
$function$;

REVOKE ALL ON FUNCTION public.award_game_coins(uuid) FROM PUBLIC, anon, authenticated;

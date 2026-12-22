CREATE OR REPLACE FUNCTION public.get_my_completed_games()
RETURNS TABLE (
  id uuid,
  game_mode text,
  total_players integer,
  completed_at timestamptz,
  rank integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    game.id,
    game.game_mode::text,
    game.total_players::integer,
    game.completed_at,
    participant.rank::integer
  FROM public.games AS game
  JOIN public.game_players AS participant
    ON participant.game_id = game.id
  WHERE auth.uid() IS NOT NULL
    AND participant.user_id = auth.uid()
    AND lower(game.status::text) = 'completed'
  ORDER BY game.completed_at DESC NULLS LAST, game.id;
$function$;

REVOKE ALL ON FUNCTION public.get_my_completed_games() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_completed_games() TO authenticated;

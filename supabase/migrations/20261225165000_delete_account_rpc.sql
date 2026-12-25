CREATE OR REPLACE FUNCTION public.delete_user_data(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A user is required.';
  END IF;

  IF COALESCE(auth.jwt()->>'role', '') <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the service role may delete account data.';
  END IF;

  DELETE FROM public.referrals
  WHERE referrer_user_id = p_user_id
     OR referred_user_id = p_user_id;

  DELETE FROM public.user_referral_codes
  WHERE user_id = p_user_id;

  DELETE FROM public.coin_transactions
  WHERE user_id = p_user_id;

  DELETE FROM public.user_wallets
  WHERE user_id = p_user_id;

  DELETE FROM public.game_players
  WHERE game_id IN (
    SELECT id
    FROM public.games
    WHERE host_user_id = p_user_id
  )
     OR user_id = p_user_id;

  DELETE FROM public.games
  WHERE host_user_id = p_user_id;

  DELETE FROM public.coin_game_rooms
  WHERE creator_user_id = p_user_id;

  DELETE FROM public.coin_game_players
  WHERE user_id = p_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.delete_user_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_data(uuid) TO service_role;

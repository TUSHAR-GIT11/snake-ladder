CREATE TABLE public.account_deletion_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  email text,
  deleted_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT account_deletion_logs_user_id_unique UNIQUE (user_id)
);

COMMENT ON TABLE public.account_deletion_logs IS
  'Immutable audit records for permanently deleted Snake & Ladder accounts.';
COMMENT ON COLUMN public.account_deletion_logs.user_id IS
  'Auth user ID captured before the auth.users record is deleted.';
COMMENT ON COLUMN public.account_deletion_logs.email IS
  'Auth email captured before permanent account deletion.';
COMMENT ON COLUMN public.account_deletion_logs.deleted_at IS
  'Timestamp when the account deletion RPC recorded the deletion.';

ALTER TABLE public.account_deletion_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.account_deletion_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON TABLE public.account_deletion_logs TO service_role;

CREATE OR REPLACE FUNCTION public.delete_user_data(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_deleted_email text;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A user is required.';
  END IF;

  IF COALESCE(auth.jwt()->>'role', '') <> 'service_role' THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Only the service role may delete account data.';
  END IF;

  SELECT u.email
    INTO v_deleted_email
  FROM auth.users AS u
  WHERE u.id = p_user_id;

  INSERT INTO public.account_deletion_logs (user_id, email)
  VALUES (p_user_id, v_deleted_email)
  ON CONFLICT (user_id) DO NOTHING;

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

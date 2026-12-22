-- Repair and recreate the referral RPCs so PostgREST exposes the zero-argument
-- functions used by the app even when an earlier referral migration was skipped.

CREATE OR REPLACE FUNCTION public.get_my_referral_summary()
RETURNS TABLE (
  referral_code text,
  total_invites bigint,
  successful_referrals bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT
    code.code,
    count(referral.id),
    count(referral.id) FILTER (WHERE referral.status = 'rewarded')
  FROM public.user_referral_codes AS code
  LEFT JOIN public.referrals AS referral
    ON referral.referrer_user_id = code.user_id
  WHERE auth.uid() IS NOT NULL
    AND code.user_id = auth.uid()
  GROUP BY code.code;
$function$;

REVOKE ALL ON FUNCTION public.get_my_referral_summary()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_referral_summary()
  TO authenticated;

CREATE OR REPLACE FUNCTION public.complete_my_referral()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_referral public.referrals%ROWTYPE;
  v_confirmed_at timestamptz;
  v_wallet_count integer;
  v_now timestamptz := now();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Sign in to complete a referral.';
  END IF;

  SELECT confirmed_at INTO v_confirmed_at
  FROM auth.users
  WHERE id = v_user_id;
  IF v_confirmed_at IS NULL THEN
    RETURN false;
  END IF;

  SELECT * INTO v_referral
  FROM public.referrals
  WHERE referred_user_id = v_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_referral.status <> 'pending' THEN
    RETURN false;
  END IF;
  IF v_referral.referrer_user_id = v_user_id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'You cannot refer yourself.';
  END IF;

  PERFORM wallet.user_id
  FROM public.user_wallets AS wallet
  WHERE wallet.user_id IN (v_referral.referrer_user_id, v_user_id)
  ORDER BY wallet.user_id
  FOR UPDATE;
  GET DIAGNOSTICS v_wallet_count = ROW_COUNT;
  IF v_wallet_count <> 2 THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'A referral wallet is unavailable.';
  END IF;

  UPDATE public.user_wallets
  SET balance = balance + 100,
      updated_at = v_now
  WHERE user_id = v_referral.referrer_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'The referrer wallet is unavailable.';
  END IF;

  UPDATE public.user_wallets
  SET balance = balance + 50,
      updated_at = v_now
  WHERE user_id = v_user_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'Your coin wallet is unavailable.';
  END IF;

  INSERT INTO public.coin_transactions (
    user_id, amount, transaction_type, reason, reference_id
  )
  VALUES
    (v_referral.referrer_user_id, 100, 'EARN', 'REFERRAL_SENT', v_referral.id),
    (v_user_id, 50, 'EARN', 'REFERRAL_RECEIVED', v_referral.id);

  UPDATE public.referrals
  SET status = 'rewarded',
      rewarded_at = v_now
  WHERE id = v_referral.id;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_my_referral()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_my_referral()
  TO authenticated;

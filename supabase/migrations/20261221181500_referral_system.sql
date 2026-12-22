CREATE TABLE public.user_referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9]{12}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referred_user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'rewarded')),
  created_at timestamptz NOT NULL DEFAULT now(),
  rewarded_at timestamptz,
  CHECK (referrer_user_id <> referred_user_id)
);

CREATE INDEX referrals_referrer_status_idx
  ON public.referrals (referrer_user_id, status);

ALTER TABLE public.user_referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_referral_codes, public.referrals
  FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._ensure_referral_code(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_code text;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'A user is required for a referral code.';
  END IF;

  SELECT code INTO v_code
  FROM public.user_referral_codes
  WHERE user_id = p_user_id;
  IF FOUND THEN
    RETURN v_code;
  END IF;

  LOOP
    v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));
    BEGIN
      INSERT INTO public.user_referral_codes (user_id, code)
      VALUES (p_user_id, v_code);
      RETURN v_code;
    EXCEPTION WHEN unique_violation THEN
      SELECT code INTO v_code
      FROM public.user_referral_codes
      WHERE user_id = p_user_id;
      IF FOUND THEN
        RETURN v_code;
      END IF;
    END;
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public._ensure_referral_code(uuid)
  FROM PUBLIC, anon, authenticated;

DO $block$
DECLARE
  v_user_id uuid;
BEGIN
  FOR v_user_id IN SELECT id FROM auth.users LOOP
    PERFORM public._ensure_referral_code(v_user_id);
  END LOOP;
END;
$block$;

CREATE OR REPLACE FUNCTION public.handle_referral_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_code text;
  v_referrer_user_id uuid;
BEGIN
  PERFORM public._ensure_referral_code(NEW.id);

  v_code := upper(btrim(COALESCE(NEW.raw_user_meta_data ->> 'referral_code', '')));
  IF v_code = '' THEN
    RETURN NEW;
  END IF;

  SELECT user_id INTO v_referrer_user_id
  FROM public.user_referral_codes
  WHERE code = v_code;
  IF NOT FOUND THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'Invalid referral code.';
  END IF;
  IF v_referrer_user_id = NEW.id THEN
    RAISE EXCEPTION USING ERRCODE = '22023', MESSAGE = 'You cannot refer yourself.';
  END IF;

  INSERT INTO public.referrals (
    referrer_user_id,
    referred_user_id,
    referral_code
  )
  VALUES (v_referrer_user_id, NEW.id, v_code);

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.handle_referral_signup()
  FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_auth_user_create_referral
  ON auth.users;
CREATE TRIGGER on_auth_user_create_referral
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_referral_signup();

CREATE OR REPLACE FUNCTION public.validate_referral_code(p_code text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_referral_codes
    WHERE code = upper(btrim(COALESCE(p_code, '')))
      AND user_id IS DISTINCT FROM auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.validate_referral_code(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_referral_code(text)
  TO anon, authenticated;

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

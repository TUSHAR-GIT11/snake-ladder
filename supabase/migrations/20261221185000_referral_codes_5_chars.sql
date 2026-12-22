BEGIN;

-- pgcrypto provides cryptographically secure random bytes. Do not move or recreate
-- an existing extension; the generator below discovers its actual installed schema.
DO $pgcrypto$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_extension
    WHERE extname = 'pgcrypto'
  ) THEN
    EXECUTE 'CREATE EXTENSION pgcrypto';
  END IF;
END;
$pgcrypto$;

-- Generate one character at a time, rejecting bytes that would introduce modulo bias.
CREATE OR REPLACE FUNCTION public._generate_referral_code()
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_alphabet text := 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  v_code text := '';
  v_byte integer;
  v_extension_schema text;
BEGIN
  SELECT n.nspname
  INTO v_extension_schema
  FROM pg_extension AS ext
  JOIN pg_namespace AS ns
    ON ns.oid = ext.extnamespace
  WHERE ext.extname = 'pgcrypto';

  IF v_extension_schema IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'The pgcrypto extension is unavailable.';
  END IF;

  WHILE char_length(v_code) < 5 LOOP
    EXECUTE format(
      'SELECT get_byte(%I.gen_random_bytes(1), 0)',
      v_extension_schema
    ) INTO v_byte;
    IF v_byte < 252 THEN
      v_code := v_code || substr(v_alphabet, (v_byte % char_length(v_alphabet)) + 1, 1);
    END IF;
  END LOOP;

  RETURN v_code;
END;
$function$;

REVOKE ALL ON FUNCTION public._generate_referral_code()
  FROM PUBLIC, anon, authenticated;

-- Safely replace only codes that are not already valid 5-character codes.
-- Existing valid codes are left unchanged, and rerunning this migration rotates nothing.
CREATE OR REPLACE FUNCTION public._regenerate_referral_codes_5char()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_row record;
  v_old_code text;
  v_temp_code text;
  v_new_code text;
  v_attempt integer;
  v_retry integer;
  v_user_ids uuid[] := ARRAY[]::uuid[];
  v_old_codes text[] := ARRAY[]::text[];
  v_temp_codes text[] := ARRAY[]::text[];
  v_new_codes text[] := ARRAY[]::text[];
BEGIN
  LOCK TABLE public.user_referral_codes IN EXCLUSIVE MODE;

  -- Allocate every final code before allocating any temporary code. This ensures
  -- final codes are unique against existing and all sibling generated codes,
  -- and temporary codes can explicitly avoid every final code.
  FOR v_row IN
    SELECT user_id, code
    FROM public.user_referral_codes
    ORDER BY created_at, user_id
  LOOP
    v_old_code := v_row.code;

    IF v_old_code ~ '^[A-Z0-9]{5}$' THEN
      CONTINUE;
    END IF;

    v_attempt := 0;
    LOOP
      v_attempt := v_attempt + 1;
      v_new_code := public._generate_referral_code();

      EXIT WHEN v_attempt <= 100
        AND v_new_code <> ALL(v_new_codes)
        AND NOT EXISTS (
          SELECT 1
          FROM public.user_referral_codes AS code_row
          WHERE code_row.code = v_new_code
        );

      IF v_attempt >= 100 THEN
        RAISE EXCEPTION USING
          ERRCODE = 'P0001',
          MESSAGE = 'Could not generate a unique 5-character referral code after 100 attempts.';
      END IF;
    END LOOP;

    v_user_ids := array_append(v_user_ids, v_row.user_id);
    v_old_codes := array_append(v_old_codes, v_old_code);
    v_new_codes := array_append(v_new_codes, v_new_code);
  END LOOP;

  FOR v_attempt IN 1 .. coalesce(array_length(v_user_ids, 1), 0) LOOP
    v_retry := 0;
    LOOP
      v_retry := v_retry + 1;
      v_temp_code := public._generate_referral_code();

      EXIT WHEN v_retry <= 100
        AND v_temp_code <> ALL(v_temp_codes)
        AND v_temp_code <> ALL(v_new_codes)
        AND NOT EXISTS (
          SELECT 1
          FROM public.user_referral_codes AS code_row
          WHERE code_row.code = v_temp_code
        );

      IF v_retry >= 100 THEN
        RAISE EXCEPTION USING
          ERRCODE = 'P0001',
          MESSAGE = 'Could not allocate a unique temporary referral code after 100 attempts.';
      END IF;
    END LOOP;

    v_temp_codes := array_append(v_temp_codes, v_temp_code);
  END LOOP;

  -- Move invalid codes to temporary unique values so the final UNIQUE constraint
  -- cannot collide with an existing code while old values are being replaced.
  FOR v_attempt IN 1 .. coalesce(array_length(v_user_ids, 1), 0) LOOP
    UPDATE public.user_referral_codes
    SET code = v_temp_codes[v_attempt]
    WHERE user_id = v_user_ids[v_attempt];
  END LOOP;

  FOR v_attempt IN 1 .. coalesce(array_length(v_user_ids, 1), 0) LOOP
    UPDATE public.user_referral_codes
    SET code = v_new_codes[v_attempt]
    WHERE user_id = v_user_ids[v_attempt];

    UPDATE public.referrals
    SET referral_code = v_new_codes[v_attempt]
    WHERE referrer_user_id = v_user_ids[v_attempt]
      AND referral_code = v_old_codes[v_attempt];
  END LOOP;

  -- Synchronize every remaining referral row with the referrer's final code.
  UPDATE public.referrals AS referral
  SET referral_code = code_row.code
  FROM public.user_referral_codes AS code_row
  WHERE code_row.user_id = referral.referrer_user_id
    AND referral.referral_code IS DISTINCT FROM code_row.code;
END;
$function$;

REVOKE ALL ON FUNCTION public._regenerate_referral_codes_5char()
  FROM PUBLIC, anon, authenticated;

-- Temporarily remove the 12-character constraint. The existing code check is
-- known from the referral migration and is recreated below with the 5-character rule.
ALTER TABLE public.user_referral_codes
DROP CONSTRAINT IF EXISTS "user_referral_codes_code_check";

SELECT public._regenerate_referral_codes_5char();

DROP FUNCTION public._regenerate_referral_codes_5char();

ALTER TABLE public.user_referral_codes
ADD CONSTRAINT "user_referral_codes_code_check"
CHECK (code ~ '^[A-Z0-9]{5}$');

-- Generate or return codes using the secure generator, with bounded collision retries.
CREATE OR REPLACE FUNCTION public._ensure_referral_code(p_user_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  v_code text;
  v_attempt integer := 0;
  v_exists boolean;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'A user is required for a referral code.';
  END IF;

  -- Serialize allocation for this user. hashtext is used only as a stable
  -- advisory-lock key; different users may share a hash and only wait briefly.
  PERFORM pg_advisory_xact_lock(hashtext(p_user_id::text));

  SELECT code INTO v_code
  FROM public.user_referral_codes
  WHERE user_id = p_user_id;
  v_exists := FOUND;

  IF v_exists AND v_code ~ '^[A-Z0-9]{5}$' THEN
    RETURN v_code;
  END IF;

  LOOP
    v_attempt := v_attempt + 1;
    v_code := public._generate_referral_code();

    BEGIN
      IF v_exists THEN
        UPDATE public.user_referral_codes
        SET code = v_code
        WHERE user_id = p_user_id;
      ELSE
        INSERT INTO public.user_referral_codes (user_id, code)
        VALUES (p_user_id, v_code);
      END IF;

      RETURN v_code;
    EXCEPTION WHEN unique_violation THEN
      IF v_attempt >= 100 THEN
        RAISE EXCEPTION USING
          ERRCODE = 'P0001',
          MESSAGE = 'Could not generate a unique referral code after 100 attempts.';
      END IF;
    END;
  END LOOP;
END;
$function$;

REVOKE ALL ON FUNCTION public._ensure_referral_code(uuid)
  FROM PUBLIC, anon, authenticated;

-- Keep referral validation restricted to the exact 5-character character set.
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
      AND code ~ '^[A-Z0-9]{5}$'
      AND user_id IS DISTINCT FROM auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.validate_referral_code(text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_referral_code(text)
  TO anon, authenticated;

COMMENT ON TABLE public.user_referral_codes IS
'User referral codes - 5-character uppercase alphanumeric (A-Z, 0-9). Used to generate new user referral links.';

-- Reward a pending referral exactly once. The referral row and both wallet rows
-- are locked; the conditional status update prevents concurrent or repeated settlement.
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
  v_ledger_count integer;
  v_now timestamptz := now();
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION USING
      ERRCODE = '42501',
      MESSAGE = 'Sign in to complete a referral.';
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
    RAISE EXCEPTION USING
      ERRCODE = '22023',
      MESSAGE = 'You cannot refer yourself.';
  END IF;

  SELECT count(*)
  INTO v_ledger_count
  FROM public.coin_transactions
  WHERE reference_id = v_referral.id
    AND reason IN ('REFERRAL_SENT', 'REFERRAL_RECEIVED');

  IF v_ledger_count <> 0 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'The referral reward ledger is inconsistent.';
  END IF;

  PERFORM wallet.user_id
  FROM public.user_wallets AS wallet
  WHERE wallet.user_id IN (v_referral.referrer_user_id, v_user_id)
  ORDER BY wallet.user_id
  FOR UPDATE;

  GET DIAGNOSTICS v_wallet_count = ROW_COUNT;
  IF v_wallet_count <> 2 THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'A referral wallet is unavailable.';
  END IF;

  UPDATE public.user_wallets
  SET balance = balance + 100,
      updated_at = v_now
  WHERE user_id = v_referral.referrer_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'The referrer wallet is unavailable.';
  END IF;

  UPDATE public.user_wallets
  SET balance = balance + 50,
      updated_at = v_now
  WHERE user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'Your coin wallet is unavailable.';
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
  WHERE id = v_referral.id
    AND status = 'pending';

  IF NOT FOUND THEN
    RAISE EXCEPTION USING
      ERRCODE = 'P0001',
      MESSAGE = 'The referral reward could not be finalized.';
  END IF;

  RETURN true;
END;
$function$;

REVOKE ALL ON FUNCTION public.complete_my_referral()
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.complete_my_referral()
  TO authenticated;

COMMIT;

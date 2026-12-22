ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.user_wallets FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.user_wallets TO authenticated;

DROP POLICY IF EXISTS user_wallets_select_own ON public.user_wallets;
CREATE POLICY user_wallets_select_own
  ON public.user_wallets FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS user_wallets_select_own_guard ON public.user_wallets;
CREATE POLICY user_wallets_select_own_guard
  ON public.user_wallets AS RESTRICTIVE FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

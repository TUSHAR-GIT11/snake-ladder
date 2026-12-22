ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_transactions ENABLE ROW LEVEL SECURITY;

REVOKE SELECT ON TABLE public.games, public.game_players, public.coin_transactions
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.games, public.game_players, public.coin_transactions TO authenticated;

CREATE INDEX IF NOT EXISTS game_players_user_game_history_idx
  ON public.game_players (user_id, game_id)
  WHERE user_id IS NOT NULL;

DROP POLICY IF EXISTS game_players_select_own_results
  ON public.game_players;
CREATE POLICY game_players_select_own_results
  ON public.game_players FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS game_players_select_own_results_guard
  ON public.game_players;
CREATE POLICY game_players_select_own_results_guard
  ON public.game_players AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS games_select_as_participant
  ON public.games;
CREATE POLICY games_select_as_participant
  ON public.games FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.game_players AS participant
      WHERE participant.game_id = games.id
        AND participant.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS games_select_as_participant_guard
  ON public.games;
CREATE POLICY games_select_as_participant_guard
  ON public.games AS RESTRICTIVE FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.game_players AS participant
      WHERE participant.game_id = games.id
        AND participant.user_id = (SELECT auth.uid())
    )
  );

DROP POLICY IF EXISTS coin_transactions_select_own
  ON public.coin_transactions;
CREATE POLICY coin_transactions_select_own
  ON public.coin_transactions FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS coin_transactions_select_own_guard
  ON public.coin_transactions;
CREATE POLICY coin_transactions_select_own_guard
  ON public.coin_transactions AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

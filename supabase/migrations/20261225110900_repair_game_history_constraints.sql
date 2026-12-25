-- Repair game-history persistence for existing databases whose games table
-- status constraint or RLS policies differ from the app's current schema.

DO $block$
DECLARE
  v_constraint record;
  v_status_attnum smallint;
BEGIN
  SELECT attnum
  INTO v_status_attnum
  FROM pg_attribute
  WHERE attrelid = 'public.games'::regclass
    AND attname = 'status'
    AND NOT attisdropped;

  IF v_status_attnum IS NOT NULL THEN
    FOR v_constraint IN
      SELECT constraint_row.conname
      FROM pg_constraint AS constraint_row
      WHERE constraint_row.conrelid = 'public.games'::regclass
        AND constraint_row.contype = 'c'
        AND constraint_row.conkey = ARRAY[v_status_attnum]::smallint[]
        AND pg_get_constraintdef(constraint_row.oid) ~* 'status'
    LOOP
      EXECUTE format(
        'ALTER TABLE public.games DROP CONSTRAINT %I',
        v_constraint.conname
      );
    END LOOP;

    ALTER TABLE public.games
      ADD CONSTRAINT games_status_check
      CHECK (
        status::text IN (
          'waiting',
          'active',
          'completed',
          'cancelled',
          'in_progress',
          'finished',
          'abandoned',
          'pending'
        )
      );
  END IF;
END;
$block$;

CREATE OR REPLACE FUNCTION public.is_game_participant(p_game_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.game_players AS participant
    WHERE participant.game_id = p_game_id
      AND participant.user_id = auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.is_game_participant(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_game_participant(uuid) TO authenticated;

ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_players ENABLE ROW LEVEL SECURITY;

DO $block$
DECLARE
  v_policy record;
BEGIN
  FOR v_policy IN
    SELECT policyname, tablename
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('games', 'game_players')
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.%I',
      v_policy.policyname,
      v_policy.tablename
    );
  END LOOP;
END;
$block$;

CREATE POLICY game_players_select_own_results
  ON public.game_players FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY game_players_select_own_results_guard
  ON public.game_players AS RESTRICTIVE FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY games_select_as_participant
  ON public.games FOR SELECT TO authenticated
  USING (public.is_game_participant(id));

CREATE POLICY games_select_as_participant_guard
  ON public.games AS RESTRICTIVE FOR SELECT TO authenticated
  USING (public.is_game_participant(id));

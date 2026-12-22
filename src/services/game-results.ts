import { supabase } from '@/lib/supabase';
import type { Player } from '@/lib/game/friends-game';

export type SavedGameMode = 'friends' | 'ai';

function getErrorFields(error: unknown) {
  const record = typeof error === 'object' && error !== null
    ? error as Record<string, unknown>
    : {};

  return {
    code: typeof record.code === 'string' ? record.code : null,
    message: typeof record.message === 'string' ? record.message : String(error),
    details: typeof record.details === 'string' ? record.details : null,
    hint: typeof record.hint === 'string' ? record.hint : null,
  };
}

function logSupabaseError(operation: string, error: unknown) {
  console.error(`[game-results] ${operation}`, getErrorFields(error));
}

async function logMatchPersistence(clientMatchId: string, hostUserId: string) {
  try {
    const { data: game, error: gameError } = await supabase
      .from('games')
      .select('id')
      .eq('client_match_id', clientMatchId)
      .eq('host_user_id', hostUserId)
      .maybeSingle();

    if (gameError) {
      logSupabaseError('Could not inspect games after save attempt', gameError);
      return;
    }

    if (!game) {
      console.info('[game-results] Persistence check', {
        gameVisibleToClient: false,
        gamePlayerRowsVisibleToClient: null,
      });
      return;
    }

    const { count, error: playersError } = await supabase
      .from('game_players')
      .select('game_id', { count: 'exact', head: true })
      .eq('game_id', game.id);

    if (playersError) {
      logSupabaseError('Could not inspect game_players after save attempt', playersError);
      return;
    }

    console.info('[game-results] Persistence check', {
      gameVisibleToClient: true,
      gamePlayerRowsVisibleToClient: count,
    });
  } catch (error) {
    logSupabaseError('Persistence check request failed', error);
  }
}

export async function saveGameResult({
  clientMatchId,
  mode,
  startedAt,
  completedAt,
  durationSeconds,
  players,
}: {
  clientMatchId: string;
  mode: SavedGameMode;
  startedAt: string;
  completedAt: string;
  durationSeconds: number;
  players: Player[];
}) {
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError) throw authError;
  const authenticatedUserId = authData.user?.id;
  if (!authenticatedUserId) throw new Error('Sign in to save match results.');

  if (__DEV__) {
    console.info('[game-results] p_game_mode', mode);
  }

  const rpcParams = {
    p_client_match_id: clientMatchId,
    p_game_mode: mode,
    p_started_at: startedAt,
    p_completed_at: completedAt,
    p_duration_seconds: durationSeconds,
    p_players: players.map((player, index) => ({
      player_name: player.name,
      user_id: player.id === 0 ? authenticatedUserId : null,
      player_color: player.color,
      final_position: player.position,
      rank: index + 1,
    })),
  };

  console.info('[game-results] save_game_result request', {
    parameterNames: Object.keys(rpcParams),
    playerJsonFields: ['player_name', 'user_id', 'player_color', 'final_position', 'rank'],
    ranking: rpcParams.p_players.map(({ rank, final_position, user_id }) => ({
      rank,
      final_position,
      isHost: user_id !== null,
    })),
  });

  let response;
  try {
    response = await supabase.rpc('save_game_result', rpcParams);
  } catch (error) {
    logSupabaseError('save_game_result request threw', error);
    await logMatchPersistence(clientMatchId, authenticatedUserId);
    throw error;
  }
  const { data, error } = response;

  if (error) {
    logSupabaseError('save_game_result RPC failed', error);
    await logMatchPersistence(clientMatchId, authenticatedUserId);
    throw error;
  }
  if (typeof data !== 'string') {
    console.error('[game-results] save_game_result returned an unexpected response', {
      responseType: typeof data,
    });
    await logMatchPersistence(clientMatchId, authenticatedUserId);
    throw new Error('The game result was not confirmed by the server.');
  }

  await logMatchPersistence(clientMatchId, authenticatedUserId);
  return data;
}

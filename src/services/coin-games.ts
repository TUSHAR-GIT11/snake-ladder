import { supabase } from '@/lib/supabase';

export type CoinGamePlayer = {
  seat: number;
  user_id: string | null;
  player_name: string;
  player_color: string;
  position: number;
  placement_rank: number | null;
  is_ai: boolean;
  left_at: string | null;
};

export type CoinGameReward = {
  amount: number;
  transaction_type: 'EARN' | 'SPEND';
  reason: string;
};

export type CoinGameTurn = {
  turn_number: number;
  player_seat: number;
  dice_roll: number;
  from_position: number;
  to_position: number;
  created_at: string;
};

export type CoinGameState = {
  room_id: string;
  room_code: string | null;
  game_mode: 'ai' | 'online';
  status: 'waiting' | 'active' | 'completed' | 'cancelled';
  creator_user_id: string;
  player_limit: number;
  current_seat: number | null;
  turn_number: number;
  started_at: string | null;
  players: CoinGamePlayer[];
  recent_turns: CoinGameTurn[];
  coin_reward: CoinGameReward | null;
};

function createRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const randomValue = Math.floor(Math.random() * 16);
    const value = character === 'x' ? randomValue : (randomValue & 0x3) | 0x8;
    return value.toString(16);
  });
}

async function requireRoomId(response: PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>) {
  const { data, error } = await response;
  if (error) {
    const rpcError = new Error(error.message);
    if (error.code) Object.assign(rpcError, { code: error.code });
    throw rpcError;
  }
  if (typeof data !== 'string') throw new Error('The server did not return a game room.');
  return data;
}

export function newCoinGameRequestId() {
  return createRequestId();
}

export async function startAiCoinGame(requestId: string) {
  return requireRoomId(supabase.rpc('start_ai_game', { p_request_id: requestId }));
}

export async function getActiveAiCoinGame() {
  const { data, error } = await supabase.rpc('get_active_ai_game');
  if (error) throw new Error(error.message);
  return typeof data === 'string' ? data : null;
}

export async function getActiveOnlineCoinRoom() {
  const { data, error } = await supabase.rpc('get_active_online_room');
  if (error) throw new Error(error.message);
  return typeof data === 'string' ? data : null;
}

export async function createOnlineCoinRoom(requestId: string, playerLimit: number) {
  return requireRoomId(supabase.rpc('create_online_room', {
    p_request_id: requestId,
    p_player_limit: playerLimit,
  }));
}

export async function setOnlineCoinRoomSize(roomId: string, playerLimit: number) {
  const { error } = await supabase.rpc('set_online_room_player_limit', {
    p_room_id: roomId,
    p_player_limit: playerLimit,
  });
  if (error) throw new Error(error.message);
}

export async function joinOnlineCoinRoom(roomCode: string) {
  return requireRoomId(supabase.rpc('join_online_room', { p_room_code: roomCode }));
}

export async function startOnlineCoinRoom(roomId: string) {
  const { error } = await supabase.rpc('start_online_room', { p_room_id: roomId });
  if (error) throw new Error(error.message);
}

export async function cancelOnlineCoinRoom(roomId: string) {
  const { error } = await supabase.rpc('cancel_online_room', { p_room_id: roomId });
  if (error) throw new Error(error.message);
}

export async function leaveOnlineCoinRoom(roomId: string) {
  const { error } = await supabase.rpc('leave_online_room', { p_room_id: roomId });
  if (error) throw new Error(error.message);
}

export async function abandonCoinGame(roomId: string) {
  const { error } = await supabase.rpc('abandon_coin_game', { p_room_id: roomId });
  if (error) throw new Error(error.message);
}

export async function leaveActiveOnlineMatch(roomId: string) {
  const { error } = await supabase.rpc('leave_active_online_match', { p_room_id: roomId });
  if (error) throw new Error(error.message);
}

export async function leaveOnlineMatch(roomId: string, userId: string) {
  const game = await fetchCoinGameState(roomId);
  if (game.game_mode !== 'online') throw new Error('This is not an online match.');

  if (game.status === 'waiting') {
    if (isOnlineRoomHost(game, userId)) {
      await cancelOnlineCoinRoom(roomId);
    } else {
      await leaveOnlineCoinRoom(roomId);
    }
  } else if (game.status === 'active') {
    await leaveActiveOnlineMatch(roomId);
  }
}

export function isOnlineRoomHost(game: CoinGameState, userId: string) {
  return game.creator_user_id === userId || game.players.some((player) =>
    player.seat === 1
      && player.user_id === userId
      && player.left_at === null
      && !player.is_ai,
  );
}

export async function fetchCoinGameState(roomId: string): Promise<CoinGameState> {
  const { data, error } = await supabase.rpc('get_coin_game_state', { p_room_id: roomId });
  if (error) throw new Error(error.message);
  if (typeof data !== 'object' || data === null || !('room_id' in data)) {
    throw new Error('The server returned an invalid game state.');
  }
  return data as CoinGameState;
}

export async function rollCoinGame(roomId: string, actionId: string) {
  const { data, error } = await supabase.rpc('roll_coin_game', {
    p_room_id: roomId,
    p_action_id: actionId,
  });
  if (error) throw new Error(error.message);
  if (typeof data !== 'object' || data === null || !('room_id' in data)) {
    throw new Error('The server returned an invalid game state.');
  }
  return data as CoinGameState;
}

import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Player } from '@/lib/game/friends-game';

const KEY = 'snake-ladders:unfinished-ai-match:v1';

export type AiMatchDraft = {
  version: 1;
  clientMatchId: string;
  startedAt: number;
  players: Player[];
  currentTurn: number;
  dice: number;
  rollKey: number;
  placements: Player[];
};

function isPlayer(value: unknown): value is Player {
  if (typeof value !== 'object' || value === null) return false;
  const player = value as Partial<Player>;
  return Number.isInteger(player.id) && typeof player.name === 'string'
    && Number.isInteger(player.position) && (player.position ?? 0) >= 1 && (player.position ?? 101) <= 100
    && typeof player.color === 'string';
}

export function isValidAiMatchDraft(value: unknown): value is AiMatchDraft {
  if (typeof value !== 'object' || value === null) return false;
  const draft = value as Partial<AiMatchDraft>;
  return draft.version === 1 && typeof draft.clientMatchId === 'string' && draft.clientMatchId.length > 0
    && typeof draft.startedAt === 'number' && Number.isFinite(draft.startedAt) && draft.startedAt > 0
    && Array.isArray(draft.players) && draft.players.length === 2 && draft.players.every(isPlayer)
    && Number.isInteger(draft.currentTurn) && (draft.currentTurn === 0 || draft.currentTurn === 1)
    && Number.isInteger(draft.dice) && (draft.dice ?? 0) >= 1 && (draft.dice ?? 7) <= 6
    && Number.isInteger(draft.rollKey) && (draft.rollKey ?? -1) >= 0
    && Array.isArray(draft.placements) && draft.placements.every(isPlayer)
    && draft.placements.length < draft.players.length;
}

export async function loadAiMatchDraft(): Promise<AiMatchDraft | null> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isValidAiMatchDraft(parsed)) return parsed;
  } catch {
    // Invalid persisted JSON is treated as stale state.
  }
  await AsyncStorage.removeItem(KEY);
  return null;
}

export async function saveAiMatchDraft(draft: AiMatchDraft) {
  if (isValidAiMatchDraft(draft)) await AsyncStorage.setItem(KEY, JSON.stringify(draft));
}

export async function discardAiMatchDraft() {
  await AsyncStorage.removeItem(KEY);
}

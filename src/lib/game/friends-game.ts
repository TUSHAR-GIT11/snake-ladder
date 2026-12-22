export type Player = {
  id: number;
  name: string;
  position: number;
  color: string;
};

export const PLAYER_COLORS = ['#F4C76B', '#6BC7B4', '#F28B72', '#9D9CF6'] as const;
export const TOKEN_STEP_DURATION_MS = 120;
export const TOKEN_SPECIAL_MOVE_DURATION_MS = 580;

export const SNAKES: Readonly<Record<number, number>> = {
  99: 54,
  95: 72,
  89: 68,
  74: 53,
  62: 19,
  46: 25,
  16: 6,
};

export const LADDERS: Readonly<Record<number, number>> = {
  2: 38,
  7: 14,
  15: 26,
  31: 52,
  44: 64,
  67: 88,
  78: 97,
};

export function getBoardCellPosition(position: number) {
  if (position < 1 || position > 100) return null;
  const rowFromBottom = Math.floor((position - 1) / 10);
  const offset = (position - 1) % 10;
  return {
    row: 9 - rowFromBottom,
    column: rowFromBottom % 2 === 0 ? offset : 9 - offset,
  };
}

export function getBoardNumberAt(row: number, column: number) {
  const rowFromBottom = 9 - row;
  return rowFromBottom * 10 + (rowFromBottom % 2 === 0 ? column + 1 : 10 - column);
}

export function resolveLanding(position: number, snakesEnabled: boolean, laddersEnabled: boolean) {
  if (snakesEnabled && SNAKES[position]) return { position: SNAKES[position], type: 'snake' as const };
  if (laddersEnabled && LADDERS[position]) return { position: LADDERS[position], type: 'ladder' as const };
  return { position, type: null };
}

export function getNextTurn(currentIndex: number, playerCount: number) {
  return (currentIndex + 1) % playerCount;
}

export function getNextActiveTurn(
  currentIndex: number,
  players: readonly Player[],
  finishedPlayerIds: readonly number[],
) {
  for (let offset = 1; offset <= players.length; offset += 1) {
    const nextIndex = (currentIndex + offset) % players.length;
    if (!finishedPlayerIds.includes(players[nextIndex].id)) return nextIndex;
  }
  return currentIndex;
}

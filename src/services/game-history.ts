import { supabase } from '@/lib/supabase';

export type MatchRecord = {
  id: string;
  mode: string;
  rank: number | null;
  playerCount: number | null;
  completedAt: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : null;
}

function numberValue(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

export async function fetchMatchHistory() {
  const matches: MatchRecord[] = [];
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .rpc('get_my_completed_games')
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    const page = (Array.isArray(data) ? data : []).filter(isRecord);
    for (const row of page) {
      const id = stringValue(row.id);
      const mode = stringValue(row.game_mode);
      if (!id || !mode) continue;
      matches.push({
        id,
        mode,
        rank: numberValue(row.rank),
        playerCount: numberValue(row.total_players),
        completedAt: stringValue(row.completed_at),
      });
    }

    if (page.length < pageSize) break;
  }

  return matches;
}

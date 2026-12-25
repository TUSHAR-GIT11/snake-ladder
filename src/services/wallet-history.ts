import { supabase } from '@/lib/supabase';

export type WalletActivity = {
  amount: number;
  transactionType: string;
  reason: string;
  createdAt: string | null;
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

export async function fetchWalletHistory(userId: string) {
  const activity: WalletActivity[] = [];
  const pageSize = 500;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await supabase
      .from('coin_transactions')
      .select('amount, transaction_type, reason, created_at')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + pageSize - 1);
    if (error) throw error;

    const page = (Array.isArray(data) ? data : []).filter(isRecord);
    for (const row of page) {
      const amount = numberValue(row.amount);
      const transactionType = stringValue(row.transaction_type);
      const reason = stringValue(row.reason);
      if (amount === null || !transactionType || !reason) continue;
      activity.push({
        amount,
        transactionType,
        reason,
        createdAt: stringValue(row.created_at),
      });
    }

    if (page.length < pageSize) break;
  }

  return activity;
}

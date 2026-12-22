import { supabase } from '@/lib/supabase';

export const AI_MINIMUM_BALANCE = 50;

export async function fetchCoinBalance(userId: string) {
  const { data, error } = await supabase
    .from('user_wallets')
    .select('balance')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  if (!data || typeof data.balance !== 'number' || !Number.isFinite(data.balance)) {
    throw new Error('Your coin wallet is unavailable. Please try again.');
  }

  return data.balance;
}


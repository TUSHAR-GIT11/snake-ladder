import { supabase } from '@/lib/supabase';
export type ReferralSummary = {
  code: string;
  totalInvites: number;
  successfulReferrals: number;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function countValue(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : null;
}

export function normalizeReferralCode(code: string) {
  return code.trim().toUpperCase();
}

export async function validateReferralCode(code: string) {
  const { data, error } = await supabase.rpc('validate_referral_code', {
    p_code: normalizeReferralCode(code),
  });
  if (error) throw error;
  if (typeof data !== 'boolean') throw new Error('The server returned an invalid referral-code response.');
  return data;
}

export async function fetchReferralSummary(): Promise<ReferralSummary> {
  const { data, error } = await supabase.rpc('get_my_referral_summary');
  if (error) throw error;

  const row: unknown = Array.isArray(data) ? data[0] : null;
  if (!isRecord(row)) throw new Error('The server did not return your referral details.');

  const code = typeof row.referral_code === 'string' ? row.referral_code : null;
  const totalInvites = countValue(row.total_invites);
  const successfulReferrals = countValue(row.successful_referrals);
  if (!code || totalInvites === null || successfulReferrals === null) {
    throw new Error('The server returned incomplete referral details.');
  }

  return { code, totalInvites, successfulReferrals };
}

export async function completePendingReferral() {
  const { data, error } = await supabase.rpc('complete_my_referral');
  if (error) throw error;
  if (typeof data !== 'boolean') throw new Error('The server returned an invalid referral-reward response.');
  return data;
}

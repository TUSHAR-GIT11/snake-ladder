import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/lib/supabase';

const PENDING_SIGNUP_USER_IDS_KEY = '@snakes-ladders/signup-bonus-pending-users';
const SHOWN_USER_KEY_PREFIX = '@snakes-ladders/signup-bonus-shown:';
const signupListeners = new Set<(userId: string) => void>();

async function getPendingUserIds() {
  const stored = await AsyncStorage.getItem(PENDING_SIGNUP_USER_IDS_KEY);
  if (!stored) return [];

  const userIds: unknown = JSON.parse(stored);
  if (!Array.isArray(userIds) || !userIds.every((userId) => typeof userId === 'string')) {
    throw new Error('Stored signup bonus state is invalid.');
  }
  return userIds;
}

export async function registerPendingSignupBonus(userId: string) {
  const userIds = await getPendingUserIds();
  if (!userIds.includes(userId)) {
    await AsyncStorage.setItem(
      PENDING_SIGNUP_USER_IDS_KEY,
      JSON.stringify([...userIds, userId]),
    );
  }

  signupListeners.forEach((listener) => listener(userId));
}

export function subscribeToPendingSignupBonus(listener: (userId: string) => void) {
  signupListeners.add(listener);
  return () => {
    signupListeners.delete(listener);
  };
}

export async function getPendingSignupBonusUserIds() {
  return getPendingUserIds();
}

export async function hasShownSignupBonus(userId: string) {
  return (await AsyncStorage.getItem(`${SHOWN_USER_KEY_PREFIX}${userId}`)) === 'true';
}

export async function hasUnshownSignupBonus(userId: string) {
  const userIds = await getPendingUserIds();
  return userIds.includes(userId) && !(await hasShownSignupBonus(userId));
}

export async function markSignupBonusShown(userId: string) {
  await AsyncStorage.setItem(`${SHOWN_USER_KEY_PREFIX}${userId}`, 'true');
}

export async function verifySignupBonusInWallet(userId: string) {
  const [walletResult, transactionResult] = await Promise.all([
    supabase
      .from('user_wallets')
      .select('user_id')
      .eq('user_id', userId)
      .maybeSingle(),
    supabase
      .from('coin_transactions')
      .select('reason')
      .eq('user_id', userId)
      .eq('reason', 'SIGNUP_BONUS')
      .limit(1)
      .maybeSingle(),
  ]);

  if (walletResult.error) throw walletResult.error;
  if (transactionResult.error) throw transactionResult.error;

  return Boolean(walletResult.data && transactionResult.data);
}

import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { completePendingReferral } from '@/services/referrals';

export function ReferralRewardController() {
  const { user, loading } = useAuth();
  const { refreshBalance } = useCoinWallet();

  useEffect(() => {
    if (loading || !user?.id) return;

    let active = true;
    let inFlight = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let lastAttemptAt = 0;

    const processReferral = async () => {
      if (!active || inFlight || Date.now() - lastAttemptAt < 5_000) return;
      lastAttemptAt = Date.now();
      inFlight = true;

      try {
        const rewarded = await completePendingReferral();
        if (rewarded && active) {
          try {
            await refreshBalance();
          } catch (error) {
            console.error('[referrals] Reward was recorded, but the wallet balance could not be refreshed', error);
          }
        }
      } catch (error) {
        console.error('[referrals] Could not process pending referral reward', error);
        if (active) retryTimer = setTimeout(() => void processReferral(), 30_000);
      } finally {
        inFlight = false;
      }
    };

    void processReferral();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void processReferral();
    });

    return () => {
      active = false;
      if (retryTimer) clearTimeout(retryTimer);
      subscription.remove();
    };
  }, [loading, refreshBalance, user?.id]);

  return null;
}

import { createContext, PropsWithChildren, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { fetchCoinBalance } from '@/services/coin-economy';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';

type CoinWalletContextValue = {
  balance: number | null;
  refreshBalance: () => Promise<number>;
};

const CoinWalletContext = createContext<CoinWalletContextValue | undefined>(undefined);

export function CoinWalletProvider({ children }: PropsWithChildren) {
  const { user } = useAuth();
  const userId = user?.id;
  const [wallet, setWallet] = useState<{ userId: string; balance: number } | null>(null);

  const refreshBalance = useCallback(async () => {
    if (!userId) throw new Error('Sign in to view your coin balance.');
    const balance = await fetchCoinBalance(userId);
    setWallet({ userId, balance });
    return balance;
  }, [userId]);

  useEffect(() => {
    if (!userId) return;

    let active = true;
    let realtimeConnected = false;
    let pollingFallbackLogged = false;
    const refresh = async () => {
      try {
        const balance = await fetchCoinBalance(userId);
        if (active) setWallet({ userId, balance });
      } catch (error) {
        console.error('[coin-wallet] Could not load coin balance', error);
        if (active) setWallet(null);
      }
    };

    void refresh();
    const pollingFallback = setInterval(() => {
      if (!realtimeConnected) void refresh();
    }, 15_000);
    const channel = supabase
      .channel(`coin-wallet-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'user_wallets',
          filter: `user_id=eq.${userId}`,
        },
        () => {
          void refresh();
        },
      )
      .subscribe((status, error) => {
        if (!active) return;

        if (status === 'SUBSCRIBED') {
          realtimeConnected = true;
          pollingFallbackLogged = false;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          realtimeConnected = false;
          if (!pollingFallbackLogged) {
            console.info('[coin-wallet] Realtime unavailable; using polling fallback.', {
              status,
              message: error?.message,
            });
            pollingFallbackLogged = true;
          }
          void refresh();
        } else if (status === 'CLOSED') {
          realtimeConnected = false;
          void refresh();
        }
      });

    return () => {
      active = false;
      clearInterval(pollingFallback);
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const value = useMemo<CoinWalletContextValue>(() => ({
    balance: wallet?.userId === userId && wallet ? wallet.balance : null,
    refreshBalance,
  }), [refreshBalance, userId, wallet]);

  return <CoinWalletContext.Provider value={value}>{children}</CoinWalletContext.Provider>;
}

export function useCoinWallet() {
  const context = useContext(CoinWalletContext);
  if (!context) throw new Error('useCoinWallet must be used inside CoinWalletProvider.');
  return context;
}

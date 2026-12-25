import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

type AuthContextValue = {
  user: User | null;
  session: Session | null;
  isGuest: boolean;
  loading: boolean;
  startGuestSession: () => Promise<void>;
  signOut: () => Promise<void>;
};

const GUEST_SESSION_KEY = 'guest_session_active';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [loading, setLoading] = useState(true);
  const hasBootstrapped = useRef(false);

  useEffect(() => {
    let active = true;
    let authChangedDuringBootstrap = false;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (event !== 'INITIAL_SESSION' && !hasBootstrapped.current) authChangedDuringBootstrap = true;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user) {
        setIsGuest(false);
        void AsyncStorage.removeItem(GUEST_SESSION_KEY).catch((error: unknown) => {
          console.error('[auth] Could not clear guest session', error);
        });
      }
      if (hasBootstrapped.current) setLoading(false);
    });

    void (async () => {
      try {
        const [{ data, error }, savedGuestSession] = await Promise.all([
          supabase.auth.getSession(),
          AsyncStorage.getItem(GUEST_SESSION_KEY).catch((storageError: unknown) => {
            console.error('[auth] Could not restore guest session', storageError);
            return null;
          }),
        ]);
        if (error) throw error;
        if (!active) return;
        if (!authChangedDuringBootstrap) {
          const nextSession = data.session;
          setSession(nextSession);
          setUser(nextSession?.user ?? null);
          setIsGuest(!nextSession?.user && savedGuestSession === 'true');
        }
      } catch (error) {
        console.error('[auth] Could not restore session state', error);
      } finally {
        if (active) {
          hasBootstrapped.current = true;
          setLoading(false);
        }
      }
    })();

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    session,
    isGuest,
    loading,
    startGuestSession: async () => {
      if (user) throw new Error('Sign out before starting a guest session.');
      await AsyncStorage.setItem(GUEST_SESSION_KEY, 'true');
      setIsGuest(true);
    },
    signOut: async () => {
      if (isGuest) {
        await AsyncStorage.removeItem(GUEST_SESSION_KEY);
        setIsGuest(false);
        return;
      }
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  }), [user, session, isGuest, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

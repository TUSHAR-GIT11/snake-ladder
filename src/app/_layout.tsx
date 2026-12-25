import '../global.css';

import { useCallback, useEffect, useRef } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { ActivityIndicator, View, useColorScheme } from 'react-native';
import { SignupBonusController } from '@/components/modals/signup-bonus-controller';
import { ReferralRewardController } from '@/components/referrals/referral-reward-controller';
import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { CoinWalletProvider } from '@/contexts/coin-wallet-context';
import { hasUnshownSignupBonus } from '@/services/signup-bonus';
import { loadVibrationPreference } from '@/lib/haptics';

SplashScreen.preventAutoHideAsync();
void loadVibrationPreference();

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const hasHiddenSplash = useRef(false);
  const onLayoutRootView = useCallback(() => {
    if (hasHiddenSplash.current) return;
    hasHiddenSplash.current = true;
    SplashScreen.hide();
  }, []);

  return (
    <AuthProvider>
      <CoinWalletProvider>
        <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
          <View className="flex-1" onLayout={onLayoutRootView}>
            <AuthNavigator />
            <SignupBonusController />
            <ReferralRewardController />
          </View>
        </ThemeProvider>
      </CoinWalletProvider>
    </AuthProvider>
  );
}

function AuthNavigator() {
  const { user, isGuest, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();
  const routeGroup = segments[0];
  const routeName = segments[1];

  useEffect(() => {
    if (loading) return;
    let active = true;

    const redirect = async () => {
      if (routeGroup === '(auth)' && user) {
        if (routeName === 'signup') return;
        try {
          if (await hasUnshownSignupBonus(user.id)) return;
        } catch (error) {
          console.error('[signup-bonus] Could not check pending signup bonus', error);
        }
        if (active) router.replace('/home');
      } else if (routeGroup === '(auth)' && isGuest) {
        return;
      } else if (segments.length > 0 && routeGroup !== '(auth)' && !user && !isGuest) {
        router.replace('/login');
      }
    };

    void redirect();
    return () => {
      active = false;
    };
  }, [isGuest, loading, routeGroup, routeName, router, segments.length, user]);

  if (loading) return <View className="flex-1 items-center justify-center bg-[#031C19]"><ActivityIndicator color="#F4C76B" /></View>;
  return <Stack screenOptions={{ headerShown: false }} />;
}

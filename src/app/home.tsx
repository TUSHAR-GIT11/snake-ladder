import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect, useState } from 'react';
import { Alert, AppState, ScrollView, StatusBar, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Bot,
  Coins,
  Globe2,
  LogIn,
  UsersRound,
} from 'lucide-react-native';
import { GameModeCard } from '@/components/home/game-mode-card';
import { HomeBackground } from '@/components/home/home-background';
import { HomeGameBanner } from '@/components/home/home-game-banner';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { getTimeOfDayGreeting } from '@/lib/time-of-day-greeting';
import { ProfileAvatar } from '@/components/ui/profile-avatar';

export default function HomeScreen() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { balance: coinBalance } = useCoinWallet();
  const [greeting, setGreeting] = useState(() => getTimeOfDayGreeting());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGreeting(getTimeOfDayGreeting());
    });
    return () => subscription.remove();
  }, []);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <View className="mx-auto w-full max-w-[560px] flex-1">
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 0 }}
          showsVerticalScrollIndicator={false}
          scrollEnabled={!(isGuest || !user)}
          bounces={!(isGuest || !user)}
          alwaysBounceVertical={false}
          nestedScrollEnabled={false}
        >
          <View className={`${isGuest || !user ? 'mb-3' : 'mb-6'} flex-row items-center justify-between`}>
            <View className="flex-row items-center">
              <Pressable
                className="mr-3 h-[48px] w-[48px] items-center justify-center rounded-full border border-[#E7D7C3] bg-white"
                style={{ shadowColor: '#A96832', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                onPress={() => router.push('/profile')}
              >
                {isGuest || !user ? (
                  <ProfileAvatar name="Guest Player" selection="avatar1" size={46} />
                ) : (
                  <ProfileAvatar
                    name={
                      typeof user.user_metadata.full_name === 'string'
                        ? user.user_metadata.full_name
                        : user.email?.split('@')[0] || 'Player'
                    }
                    selection={user.user_metadata.avatar_selection}
                    size={46}
                  />
                )}
              </Pressable>
              <View>
                <Text className="text-[12px] font-medium text-[#8D8579]">{greeting},</Text>
                <Text className="mt-0.5 text-[18px] font-extrabold tracking-[-0.25px] text-[#241B14]">{user?.user_metadata.full_name || user?.email || (isGuest ? 'Guest Player' : 'Explorer')}</Text>
              </View>
            </View>
            <View className="flex-row items-center">
              <View
                className="h-[40px] w-[76px] flex-row items-center rounded-full border border-[#D8C3A5] bg-white px-1"
                style={{ shadowColor: '#A96832', shadowOpacity: 0.12, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 4 }}
                accessible
                accessibilityLabel={`Coin balance: ${coinBalance === null ? 'unavailable' : coinBalance}`}
              >
                <View className="min-w-0 flex-1 flex-row items-center pl-1">
                  <View className="h-[24px] w-[24px] items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FBF4EA]">
                    <Coins size={13} color="#A96832" strokeWidth={2.2} />
                  </View>
                  <Text className="ml-1.5 max-w-[36px] text-[12px] font-black text-[#241B14]" numberOfLines={1}>
                    {coinBalance === null ? '--' : coinBalance.toLocaleString()}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {(isGuest || !user) ? (
            <View
              className="mb-1 h-[36px] flex-row items-center pl-[61px]"
              style={{ transform: [{ translateY: -10 }] }}
            >
              <Pressable
                onPress={() => router.push('/login')}
                accessibilityRole="button"
                accessibilityLabel="Sign in to play online"
                className="h-[36px] flex-row items-center justify-center rounded-full bg-[#A96832] px-3"
                style={{
                  shadowColor: '#80583D',
                  shadowOpacity: 0.16,
                  shadowRadius: 6,
                  shadowOffset: { width: 0, height: 3 },
                  elevation: 4,
                }}
              >
                <LogIn size={15} color="#FFFFFF" strokeWidth={2.4} />
                <Text className="ml-1.5 text-[12px] font-extrabold text-white">Sign in to play online</Text>
              </Pressable>
            </View>
          ) : null}

          <View
            className="mb-6 -mx-5"
            style={isGuest || !user ? { transform: [{ translateY: -10 }] } : undefined}
          >
            <HomeGameBanner />
          </View>

          <View style={isGuest || !user ? { transform: [{ translateY: -10 }] } : undefined}>
            <View className={`${isGuest || !user ? 'mb-3' : 'mb-4'} flex-row items-end justify-between`}>
              <View>
                <Text className="text-[20px] font-black tracking-[-0.4px] text-[#241B14]">Choose game mode</Text>
                <Text className="mt-1 text-[12px] text-[#8D8579]">Every roll starts a new story.</Text>
              </View>
              <View className="mb-0.5 rounded-full border border-[#E7D7C3] bg-white px-2.5 py-1.5">
                <Text className="text-[9px] font-bold tracking-[1px] text-[#A96832]">3 WAYS TO PLAY</Text>
              </View>
            </View>

            <GameModeCard
              index={0}
              title="Play with Friends"
              subtitle="Bring 2–4 players to the board"
              eyebrow="MAKE IT A MEMORY"
              icon={UsersRound}
              iconColors={['#C98A43', '#A96832']}
              onPress={() => router.push('/game/play-with-friends')}
            />
            <GameModeCard
              index={1}
              title="Play vs AI"
              subtitle="A clever rival is waiting"
              eyebrow="TEST YOUR STRATEGY"
              icon={Bot}
              iconColors={['#C98A43', '#A96832']}
              onPress={() => router.push('/game/play-vs-ai')}
            />
            <GameModeCard
              index={2}
              title="Online Multiplayer"
              subtitle="Join friends with a room code"
              eyebrow="THE WORLD IS YOUR BOARD"
              icon={Globe2}
              iconColors={['#C98A43', '#A96832']}
              locked={isGuest || !user}
              decoration
              onPress={() => {
                if (isGuest || !user) {
                  Alert.alert('Sign in to play online', 'Online Multiplayer requires an account.', [
                    { text: 'Not now', style: 'cancel' },
                    { text: 'Sign in', onPress: () => router.push('/login') },
                  ]);
                  return;
                }
                router.push({
                  pathname: '/game/online-multiplayer',
                  params: { resumeCheck: Date.now().toString() },
                });
              }}
            />
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

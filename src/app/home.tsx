import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { Link, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Bot,
  Coins,
  Dices,
  Globe2,
  House,
  Plus,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { GameModeCard } from '@/components/home/game-mode-card';
import { HomeBackground } from '@/components/home/home-background';
import { HomeGameBanner } from '@/components/home/home-game-banner';
import { GameTheme } from '@/constants/game-theme';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { getTimeOfDayGreeting } from '@/lib/time-of-day-greeting';

export default function HomeScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { balance: coinBalance } = useCoinWallet();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [gameModesY, setGameModesY] = useState(0);
  const [greeting, setGreeting] = useState(() => getTimeOfDayGreeting());

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setGreeting(getTimeOfDayGreeting());
    });
    return () => subscription.remove();
  }, []);

  const handleModesLayout = useCallback((event: LayoutChangeEvent) => {
    setGameModesY(event.nativeEvent.layout.y);
  }, []);

  const scrollToGameModes = useCallback(() => {
    scrollRef.current?.scrollTo({ y: Math.max(0, gameModesY - 8), animated: true });
  }, [gameModesY]);

  return (
    <SafeAreaView className="flex-1" style={{ backgroundColor: '#031C19' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />
      <HomeBackground />
      <View className="mx-auto w-full max-w-[560px] flex-1">
        <ScrollView
          ref={scrollRef}
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 18 }}
          showsVerticalScrollIndicator={false}
        >
          <View className="mb-9 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Pressable
                className="mr-3 h-[48px] w-[48px] items-center justify-center rounded-full border border-[#F4C76B]/40 bg-[#124B40]"
                accessibilityRole="button"
                accessibilityLabel="Open profile"
                onPress={() => router.push('/profile')}
              >
                <UserRound size={22} color={GameTheme.gold} strokeWidth={1.8} />
              </Pressable>
              <View>
                <Text className="text-[12px] font-medium text-[#B7C9BC]">{greeting},</Text>
                <Text className="mt-0.5 text-[18px] font-extrabold tracking-[-0.25px] text-[#FFF8E8]">{user?.user_metadata.full_name || user?.email || 'Explorer'}</Text>
              </View>
            </View>
            <View className="relative h-[40px] w-[40px] items-center">
              <Pressable
                className="relative h-[40px] w-[40px] items-center justify-center rounded-full border border-white/10 bg-white/[0.05]"
                onPress={() => Alert.alert('You’re all caught up', 'New game notifications will show up here.')}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Bell size={17} color={GameTheme.text} strokeWidth={1.8} />
                <View className="absolute right-[8px] top-[7px] h-[7px] w-[7px] rounded-full border border-[#062F2A] bg-[#F4C76B]" />
              </Pressable>
              <View
                className="absolute right-0 top-[44px] z-10 h-[34px] w-[90px] flex-row items-center rounded-full border border-[#F4C76B]/45 bg-[#0B3A33] pl-2 pr-0"
                accessible
                accessibilityLabel={`Coin balance: ${coinBalance === null ? 'unavailable' : coinBalance}`}
              >
                <View className="flex-row items-center">
                  <Coins size={15} color={GameTheme.gold} strokeWidth={2} />
                  <Text className="ml-1 max-w-[48px] text-[12px] font-bold text-[#FFF8E8]" numberOfLines={1}>
                    {coinBalance === null ? '--' : coinBalance.toLocaleString()}
                  </Text>
                </View>
                <View className="ml-1.5 h-[26px] w-[26px] items-center justify-center rounded-full bg-[#F4C76B]">
                  <Plus size={16} color="#173A2D" strokeWidth={2.5} />
                </View>
              </View>
            </View>
          </View>

          <View className="mb-7 -mx-5">
            <HomeGameBanner />
          </View>

          <View onLayout={handleModesLayout}>
            <View className="mb-4 flex-row items-end justify-between">
              <View>
                <Text className="text-[20px] font-black tracking-[-0.4px] text-[#FFF8E8]">Choose game mode</Text>
                <Text className="mt-1 text-[12px] text-[#9EB8AA]">Every roll starts a new story.</Text>
              </View>
              <View className="mb-0.5 rounded-full border border-[#F4C76B]/20 bg-[#F4C76B]/[0.08] px-2.5 py-1.5">
                <Text className="text-[9px] font-bold tracking-[1px] text-[#F4C76B]">3 WAYS TO PLAY</Text>
              </View>
            </View>

            <GameModeCard
              index={0}
              title="Play with Friends"
              subtitle="Bring 2–4 players to the board"
              eyebrow="MAKE IT A MEMORY"
              icon={UsersRound}
              iconColors={['#C98A43', '#8C5535']}
              onPress={() => router.push('/game/play-with-friends')}
            />
            <GameModeCard
              index={1}
              title="Play vs AI"
              subtitle="A clever rival is waiting"
              eyebrow="TEST YOUR STRATEGY"
              icon={Bot}
              iconColors={['#348E75', '#175548']}
              onPress={() => router.push('/game/play-vs-ai')}
            />
            <GameModeCard
              index={2}
              title="Online Multiplayer"
              subtitle="Join friends with a room code"
              eyebrow="THE WORLD IS YOUR BOARD"
              icon={Globe2}
              iconColors={['#4D8BA0', '#28566D']}
              onPress={() => router.push('/game/online-multiplayer')}
            />
          </View>
        </ScrollView>

        <LinearGradient
          colors={['#0B3A33', '#062F2A']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ borderTopColor: 'rgba(255,255,255,0.07)', borderTopWidth: 1, paddingHorizontal: 28, paddingTop: 8, paddingBottom: 4 }}
        >
          <View className="mx-auto w-full max-w-[420px] flex-row items-center justify-between">
            <Link href="/home" asChild>
              <Pressable className="min-w-[56px] items-center py-1.5" accessibilityRole="tab" accessibilityState={{ selected: true }}>
                <House size={21} color={GameTheme.gold} strokeWidth={2.2} />
                <Text className="mt-1 text-[10px] font-bold text-[#F4C76B]">Home</Text>
              </Pressable>
            </Link>
            <Pressable onPress={scrollToGameModes} className="min-w-[56px] items-center py-1.5" accessibilityRole="button" accessibilityLabel="Browse game modes">
              <Dices size={21} color="#92AA9E" strokeWidth={1.8} />
              <Text className="mt-1 text-[10px] font-semibold text-[#92AA9E]">Play</Text>
            </Pressable>
            <Pressable className="min-w-[56px] items-center py-1.5" accessibilityRole="button" accessibilityLabel="Sign out" onPress={async () => {
              try { await signOut(); } catch (error) { Alert.alert('Could not sign out', error instanceof Error ? error.message : 'Please try again.'); }
            }}>
                <UserRound size={21} color="#92AA9E" strokeWidth={1.8} />
                <Text className="mt-1 text-[10px] font-semibold text-[#92AA9E]">Sign out</Text>
            </Pressable>
          </View>
        </LinearGradient>
      </View>
    </SafeAreaView>
  );
}

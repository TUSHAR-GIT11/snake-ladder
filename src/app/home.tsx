import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  ImageBackground,
  Pressable,
  ScrollView,
  StatusBar,
  Text,
  View,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';
import { Link } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import {
  Bell,
  Bot,
  Dices,
  Globe2,
  House,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { GameModeCard } from '@/components/home/game-mode-card';
import { HomeBackground } from '@/components/home/home-background';
import { GameTheme } from '@/constants/game-theme';

const bannerImage = require('../../assets/images/home-game-banner.png');

export default function HomeScreen() {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [gameModesY, setGameModesY] = useState(0);
  const diceFloat = useSharedValue(0);
  const snakeSway = useSharedValue(0);

  useEffect(() => {
    diceFloat.value = withRepeat(
      withSequence(
        withTiming(-8, { duration: 1250, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1250, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    snakeSway.value = withRepeat(
      withSequence(
        withTiming(5, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(-2, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      true,
    );
  }, [diceFloat, snakeSway]);

  const diceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: diceFloat.value }] }));
  const snakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: snakeSway.value }, { rotate: `${snakeSway.value * 1.2}deg` }],
  }));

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
          <View className="mb-5 flex-row items-center justify-between">
            <View className="flex-row items-center">
              <Link href="/login" asChild>
                <Pressable className="mr-3 h-[48px] w-[48px] items-center justify-center rounded-full border border-[#F4C76B]/40 bg-[#124B40]" accessibilityRole="button" accessibilityLabel="Open your profile">
                  <UserRound size={22} color={GameTheme.gold} strokeWidth={1.8} />
                </Pressable>
              </Link>
              <View>
                <Text className="text-[12px] font-medium text-[#B7C9BC]">Good evening,</Text>
                <Text className="mt-0.5 text-[18px] font-extrabold tracking-[-0.25px] text-[#FFF8E8]">Explorer <Text className="text-[17px]">✦</Text></Text>
              </View>
            </View>
            <Pressable
              className="relative h-[44px] w-[44px] items-center justify-center rounded-full border border-white/10 bg-white/[0.05]"
              onPress={() => Alert.alert('You’re all caught up', 'New game notifications will show up here.')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
            >
              <Bell size={19} color={GameTheme.text} strokeWidth={1.8} />
              <View className="absolute right-[9px] top-[8px] h-[7px] w-[7px] rounded-full border border-[#062F2A] bg-[#F4C76B]" />
            </Pressable>
          </View>

          <View className="mb-7 overflow-hidden rounded-[28px] border border-[#F4C76B]/25 bg-[#104B3F] shadow-xl shadow-black/25">
            <ImageBackground source={bannerImage} resizeMode="cover" className="h-[218px] justify-center">
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: '37%', bottom: 13 }, diceStyle]}>
                <View className="h-[38px] w-[38px] items-center justify-center rounded-[11px] border border-white/80 bg-[#FFF7E5] shadow-xl shadow-black/40" style={{ transform: [{ rotate: '13deg' }] }}>
                  <View className="absolute left-[8px] top-[8px] h-[6px] w-[6px] rounded-full bg-[#D65C45]" />
                  <View className="absolute right-[8px] top-[8px] h-[6px] w-[6px] rounded-full bg-[#D65C45]" />
                  <View className="h-[6px] w-[6px] rounded-full bg-[#D65C45]" />
                  <View className="absolute bottom-[8px] left-[8px] h-[6px] w-[6px] rounded-full bg-[#D65C45]" />
                  <View className="absolute bottom-[8px] right-[8px] h-[6px] w-[6px] rounded-full bg-[#D65C45]" />
                </View>
              </Animated.View>
              <Animated.View pointerEvents="none" style={[{ position: 'absolute', right: 17, top: 13 }, snakeStyle]}>
                <Text className="text-[29px]" style={{ textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 1, height: 2 }, textShadowRadius: 4 }}>🐍</Text>
              </Animated.View>
            </ImageBackground>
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
              onPress={() => Alert.alert('Play with Friends', 'Private matches for 2–4 players are coming soon.')}
            />
            <GameModeCard
              index={1}
              title="Play vs AI"
              subtitle="A clever rival is waiting"
              eyebrow="TEST YOUR STRATEGY"
              icon={Bot}
              iconColors={['#348E75', '#175548']}
              onPress={() => Alert.alert('Play vs AI', 'AI matches are coming soon.')}
            />
            <GameModeCard
              index={2}
              title="Online Multiplayer"
              subtitle="Join friends with a room code"
              eyebrow="THE WORLD IS YOUR BOARD"
              icon={Globe2}
              iconColors={['#4D8BA0', '#28566D']}
              onPress={() => Alert.alert('Online Multiplayer', 'Online rooms are coming soon.')}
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
            <Link href="/login" asChild>
              <Pressable className="min-w-[56px] items-center py-1.5" accessibilityRole="button" accessibilityLabel="Open your account">
                <UserRound size={21} color="#92AA9E" strokeWidth={1.8} />
                <Text className="mt-1 text-[10px] font-semibold text-[#92AA9E]">Profile</Text>
              </Pressable>
            </Link>
          </View>
        </LinearGradient>
      </View>
    </SafeAreaView>
  );
}

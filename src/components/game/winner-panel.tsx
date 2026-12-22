import { LinearGradient } from 'expo-linear-gradient';
import { Animated, Pressable, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { Crown, Home, RotateCcw } from 'lucide-react-native';
import type { Player } from '@/lib/game/friends-game';
import type { CoinGameReward } from '@/services/coin-games';

export function WinnerPanel({
  winner,
  placements,
  saveStatus,
  saveError,
  onRetrySave,
  onPlayAgain,
  onHome,
  coinReward = null,
  coinBalance = null,
  showUnverifiedRewardsNotice = true,
}: {
  winner: Player;
  placements: Player[];
  saveStatus: 'saving' | 'saved' | 'error';
  saveError: string | null;
  onRetrySave: () => void;
  onPlayAgain: () => void;
  onHome: () => void;
  coinReward?: CoinGameReward | null;
  coinBalance?: number | null;
  showUnverifiedRewardsNotice?: boolean;
}) {
  const [rewardScale] = useState(() => new Animated.Value(0.7));
  const [rewardOpacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!coinReward) return;
    Animated.parallel([
      Animated.spring(rewardScale, { toValue: 1, useNativeDriver: true, damping: 9 }),
      Animated.timing(rewardOpacity, { toValue: 1, duration: 280, useNativeDriver: true }),
    ]).start();
  }, [coinReward, rewardOpacity, rewardScale]);

  return (
    <LinearGradient colors={['#08251F', '#0D4638', '#071E19']} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 }}>
      <View className="mb-4 h-20 w-20 items-center justify-center rounded-full border border-[#F4C76B]/60 bg-[#F4C76B]/15 shadow-2xl shadow-black/40">
        <Crown size={40} color="#F4C76B" fill="#F4C76B" />
      </View>
      <Text className="text-[12px] font-black tracking-[3px] text-[#F4C76B]">BOARD CHAMPION</Text>
      <Text className="mt-2 text-center text-[30px] font-black text-[#FFF8E8]">{winner.name}</Text>
      <Text className="mt-1 text-center text-[13px] text-[#B7C9BC]">Final standings</Text>
      <View className="mt-5 w-full max-w-[360px] gap-2">
        {placements.map((player, index) => (
          <View key={player.id} className={`min-h-[52px] flex-row items-center rounded-2xl border px-4 ${index === 0 ? 'border-[#F4C76B]/55 bg-[#F4C76B]/15' : 'border-white/10 bg-white/[0.05]'}`}>
            <Text className={`w-12 text-[15px] font-black ${index === 0 ? 'text-[#F4C76B]' : 'text-[#D5E2D9]'}`}>
              {index + 1}{index === 0 ? 'ST' : index === 1 ? 'ND' : index === 2 ? 'RD' : 'TH'}
            </Text>
            <View className="mr-3 h-3 w-3 rounded-full border border-white/60" style={{ backgroundColor: player.color }} />
            <Text numberOfLines={1} className="flex-1 text-[14px] font-extrabold text-[#FFF8E8]">{player.name}</Text>
            <Text className="ml-2 text-[11px] font-bold text-[#B7C9BC]">{player.position} / 100</Text>
          </View>
        ))}
      </View>
      <View className="mt-4 min-h-[36px] items-center justify-center">
        <Text accessibilityLiveRegion="polite" className={`text-center text-[12px] font-bold ${saveStatus === 'saved' ? 'text-[#9BE2B0]' : saveStatus === 'error' ? 'text-[#FFB3A7]' : 'text-[#B7C9BC]'}`}>
          {saveStatus === 'saved'
            ? 'Match results saved successfully.'
            : saveStatus === 'error'
              ? saveError
              : 'Saving match results…'}
        </Text>
        {saveStatus === 'saved' && showUnverifiedRewardsNotice ? (
          <Text className="mt-2 text-center text-[11px] font-semibold text-[#D4C18A]">
            Coin rewards are disabled until match results can be verified server-side.
          </Text>
        ) : null}
        {saveStatus === 'saved' && coinReward ? (
          <Animated.View
            accessibilityLiveRegion="polite"
            style={{ opacity: rewardOpacity, transform: [{ scale: rewardScale }] }}
            className="mt-3 flex-row items-center rounded-full border border-[#F4C76B]/45 bg-[#F4C76B]/15 px-5 py-2"
          >
            <Text className="text-[17px] font-black text-[#F4C76B]">
              {coinReward.transaction_type === 'EARN' ? '+' : '-'}{coinReward.amount}
            </Text>
            <Text className="ml-2 text-[12px] font-extrabold text-[#FFF8E8]">coins confirmed</Text>
          </Animated.View>
        ) : null}
        {coinBalance !== null ? (
          <Text className="mt-2 text-center text-[11px] font-bold text-[#D4C18A]">
            Wallet balance: {coinBalance} coins
          </Text>
        ) : null}
        {saveStatus === 'error' ? (
          <Pressable
            onPress={onRetrySave}
            accessibilityRole="button"
            className="mt-1 px-3 py-1"
          >
            <Text className="text-[12px] font-black text-[#F4C76B]">Retry saving</Text>
          </Pressable>
        ) : null}
      </View>
      <Pressable onPress={onPlayAgain} className="mt-7 h-[56px] w-full max-w-[320px] flex-row items-center justify-center rounded-2xl bg-[#F4C76B]">
        <RotateCcw size={18} color="#173A2D" /><Text className="ml-2 text-[15px] font-extrabold text-[#173A2D]">Play Again</Text>
      </Pressable>
      <Pressable onPress={onHome} className="mt-3 h-[52px] w-full max-w-[320px] flex-row items-center justify-center rounded-2xl border border-white/15 bg-white/[0.04]">
        <Home size={17} color="#E7DAB8" /><Text className="ml-2 text-[14px] font-bold text-[#E7DAB8]">Home</Text>
      </Pressable>
    </LinearGradient>
  );
}

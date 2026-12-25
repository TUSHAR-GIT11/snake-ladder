import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { LinearGradient } from 'expo-linear-gradient';
import { Animated, ScrollView, Text, View } from 'react-native';
import { useEffect, useState } from 'react';
import { Bot, Crown, Home, RotateCcw, Sparkles } from 'lucide-react-native';
import type { Player } from '@/lib/game/friends-game';
import type { CoinGameReward } from '@/services/coin-games';
import { triggerHaptic } from '@/lib/haptics';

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
  guestMode = false,
  aiMode = false,
  aiHumanWon = false,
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
  guestMode?: boolean;
  aiMode?: boolean;
  aiHumanWon?: boolean;
}) {
  const [rewardScale] = useState(() => new Animated.Value(0.7));
  const [rewardOpacity] = useState(() => new Animated.Value(0));
  const isVictory = aiMode ? aiHumanWon : winner.id === 0;

  useEffect(() => {
    void triggerHaptic(isVictory ? 'success' : 'error');
  }, [isVictory]);

  useEffect(() => {
    if (saveStatus === 'error') void triggerHaptic('error');
  }, [saveStatus]);

  useEffect(() => {
    if (!coinReward) return;
    Animated.parallel([
      Animated.spring(rewardScale, { toValue: 1, useNativeDriver: true, damping: 9 }),
      Animated.timing(rewardOpacity, { toValue: 1, duration: 280, useNativeDriver: true }),
    ]).start();
  }, [coinReward, rewardOpacity, rewardScale]);

  const youPlayer = placements.find((player) => aiMode
    ? player.id === 0 || player.name === 'You'
    : player.id === 0);
  const aiPlayer = placements.find((player) => player.id === 1 || player.name === 'AI');

  return (
    <LinearGradient colors={['#FDF7EE', '#F7EADC', '#F2DFC7']} locations={[0, 0.58, 1]} style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, paddingTop: 28, paddingBottom: 30 }}
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full max-w-[390px] items-center">
          <LinearGradient
            colors={isVictory ? ['#E8C86A', '#B98A3A'] : ['#D7A5A0', '#A96862']}
            style={{ height: 96, width: 96, alignItems: 'center', justifyContent: 'center', borderRadius: 48, borderWidth: 5, borderColor: '#FFF9F0', shadowColor: '#7A5031', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 }}
          >
            {aiMode ? (
              <Bot size={42} color="#FFFDF7" strokeWidth={1.8} />
            ) : (
              <Crown size={44} color="#FFFDF7" fill="#FFFDF7" />
            )}
            <View className="absolute -right-1 -top-1 h-8 w-8 items-center justify-center rounded-full border-2 border-[#FFF9F0] bg-white">
              {isVictory ? <Sparkles size={15} color="#A96832" /> : <Crown size={15} color="#A96862" />}
            </View>
          </LinearGradient>

          {aiMode ? (
            <>
              <Text className="mt-5 text-[11px] font-black tracking-[2.8px] text-[#A96832]">AI MATCH</Text>
              <Text className={`mt-2 text-center text-[42px] font-black tracking-[-1.8px] ${isVictory ? 'text-[#25482F]' : 'text-[#633F38]'}`}>
                {isVictory ? 'You Won' : 'You Lost'}
              </Text>
              <Text className="mt-2 max-w-[330px] text-center text-[13px] font-semibold leading-5 text-[#806F60]">
                {isVictory ? 'You reached the finish line first.' : 'The AI reached the finish line first.'}
              </Text>

              <View className="mt-5 w-full rounded-[24px] border border-[#D8C3A5] bg-white px-4 py-3 shadow-sm shadow-[#A96832]/10">
                <View className="min-h-[54px] flex-row items-center">
                  <View className="h-10 w-10 items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FBF4EA]">
                    <View className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: youPlayer?.color ?? '#55B6FA' }} />
                  </View>
                  <Text className="ml-3 flex-1 text-[14px] font-extrabold text-[#241B14]">You</Text>
                  <Text className="text-[14px] font-black text-[#A96832]">{youPlayer?.position ?? 1} / 100</Text>
                </View>
                <View className="h-px bg-[#EDE1D2]" />
                <View className="min-h-[54px] flex-row items-center">
                  <View className="h-10 w-10 items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FBF4EA]">
                    <Bot size={19} color="#A96832" strokeWidth={2} />
                  </View>
                  <Text className="ml-3 flex-1 text-[14px] font-extrabold text-[#241B14]">AI</Text>
                  <Text className="text-[14px] font-black text-[#241B14]">{aiPlayer?.position ?? 1} / 100</Text>
                </View>
              </View>
            </>
          ) : (
            <>
              <Text className="mt-5 text-[11px] font-black tracking-[2.8px] text-[#A96832]">MATCH COMPLETE</Text>
              <Text className="mt-2 text-center text-[34px] font-black tracking-[-1px] text-[#241B14]">{winner.name}</Text>
              <Text className="mt-1 text-[13px] font-semibold text-[#806F60]">Board champion</Text>
              <View className="mt-5 w-full gap-2">
                {placements.map((player, index) => (
                  <View key={player.id} className={`min-h-[52px] flex-row items-center rounded-[18px] border px-4 ${index === 0 ? 'border-[#CDAE64] bg-[#FFF9E9]' : 'border-[#D8C3A5] bg-white'}`}>
                    <Text className={`w-11 text-[14px] font-black ${index === 0 ? 'text-[#A96832]' : 'text-[#806F60]'}`}>
                      {index + 1}{index === 0 ? 'ST' : index === 1 ? 'ND' : index === 2 ? 'RD' : 'TH'}
                    </Text>
                    <View className="mr-3 h-3 w-3 rounded-full" style={{ backgroundColor: player.color }} />
                    <Text numberOfLines={1} className="flex-1 text-[14px] font-extrabold text-[#241B14]">{player.name}</Text>
                    <Text className="ml-2 text-[12px] font-bold text-[#806F60]">{player.position} / 100</Text>
                  </View>
                ))}
              </View>
            </>
          )}

          <View className="mt-4 w-full min-h-[58px] items-center justify-center">
            {saveStatus === 'error' ? (
              <>
                <Text accessibilityLiveRegion="polite" className="text-center text-[12px] font-bold text-[#A96862]">{saveError ?? 'Could not save match results.'}</Text>
                <Pressable onPress={onRetrySave} accessibilityRole="button" className="mt-2 rounded-full bg-[#FFF9E9] px-4 py-2">
                  <Text className="text-[12px] font-black text-[#A96832]">Retry</Text>
                </Pressable>
              </>
            ) : saveStatus === 'saving' ? (
              <Text className="text-[12px] font-bold text-[#806F60]">Saving match result…</Text>
            ) : (
              <>
                <Text accessibilityLiveRegion="polite" className="text-center text-[12px] font-bold text-[#54745B]">
                  {guestMode ? 'Played locally' : 'Match result saved'}
                </Text>
                {coinReward ? (
                  <Animated.View
                    accessibilityLiveRegion="polite"
                    style={{ opacity: rewardOpacity, transform: [{ scale: rewardScale }] }}
                    className="mt-2 flex-row items-center rounded-full border border-[#D8C3A5] bg-[#FFF9E9] px-4 py-2"
                  >
                    <Text className="text-[14px] font-black text-[#A96832]">
                      {coinReward.transaction_type === 'EARN' ? '+' : '-'}{coinReward.amount} coins
                    </Text>
                    {coinBalance !== null ? (
                      <Text className="ml-2 border-l border-[#D8C3A5] pl-2 text-[12px] font-bold text-[#806F60]">
                        Balance {coinBalance}
                      </Text>
                    ) : null}
                  </Animated.View>
                ) : coinBalance !== null ? (
                  <Text className="mt-1 text-[12px] font-bold text-[#806F60]">Wallet balance: {coinBalance} coins</Text>
                ) : null}
              </>
            )}
          </View>

          <Pressable
            hapticFeedback="medium"
            onPress={onPlayAgain}
            className="mt-3 h-[56px] w-full overflow-hidden rounded-[18px] shadow-lg shadow-[#A96832]/20"
          >
            <LinearGradient
              colors={['#C98A43', '#A96832', '#8C5535']}
              locations={[0, 0.62, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
            <View className="flex-1 flex-row items-center justify-center">
              <RotateCcw size={19} color="#FFFFFF" strokeWidth={2.4} />
              <Text className="ml-2 text-[15px] font-black text-white">Play Again</Text>
            </View>
          </Pressable>
          <Pressable onPress={onHome} className="mt-3 h-[52px] w-full flex-row items-center justify-center rounded-[18px] border border-[#D8C3A5] bg-white">
            <Home size={18} color="#A96832" strokeWidth={2.2} />
            <Text className="ml-2 text-[14px] font-black text-[#A96832]">Home</Text>
          </Pressable>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}

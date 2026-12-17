import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronRight } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { GameTheme } from '@/constants/game-theme';

type GameModeCardProps = {
  index: number;
  title: string;
  subtitle: string;
  eyebrow: string;
  icon: LucideIcon;
  iconColors: readonly [string, string];
  onPress: () => void;
};

export function GameModeCard({
  index,
  title,
  subtitle,
  eyebrow,
  icon: Icon,
  iconColors,
  onPress,
}: GameModeCardProps) {
  const entrance = useSharedValue(0);

  useEffect(() => {
    entrance.value = withDelay(
      index * 120,
      withTiming(1, { duration: 520, easing: Easing.out(Easing.cubic) }),
    );
  }, [entrance, index]);

  const entranceStyle = useAnimatedStyle(() => ({
    opacity: entrance.value,
    transform: [{ translateY: 20 * (1 - entrance.value) }],
  }));

  return (
    <Animated.View style={[{ width: '100%' }, entranceStyle]}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${subtitle}`}
        className="mb-3 min-h-[82px] flex-row items-center rounded-[28px] border border-[#F1DBA4]/20 px-3.5 py-3 shadow-lg shadow-black/10"
        style={({ pressed }) => ({
          opacity: pressed ? 0.88 : 1,
          backgroundColor: 'rgba(13,64,56,0.38)',
          borderWidth: 1.5,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        })}
      >
        <LinearGradient colors={iconColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderColor: 'rgba(255,255,255,0.1)', borderWidth: 1 }}>
          <Icon size={22} color={GameTheme.text} strokeWidth={1.8} />
        </LinearGradient>
        <View className="ml-3.5 flex-1">
          <Text className="mb-1 text-[9px] font-bold tracking-[1.3px] text-[#E8C778]">{eyebrow}</Text>
          <Text className="text-[15px] font-extrabold tracking-[-0.2px] text-[#FFF8E8]">{title}</Text>
          <Text className="mt-0.5 text-[11px] text-[#AFC6B8]">{subtitle}</Text>
        </View>
        <View className="ml-2 h-8 w-8 items-center justify-center rounded-full bg-white/[0.04]">
          <ChevronRight size={17} color="#D7C087" />
        </View>
      </Pressable>
    </Animated.View>
  );
}

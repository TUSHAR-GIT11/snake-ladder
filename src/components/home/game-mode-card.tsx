import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect } from 'react';
import { Text, View } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { ChevronLeft, ChevronRight, Dices, LockKeyhole } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

type GameModeCardProps = {
  index: number;
  title: string;
  subtitle: string;
  eyebrow: string;
  icon: LucideIcon;
  iconColors: readonly [string, string];
  locked?: boolean;
  decoration?: boolean;
  onPress: () => void;
};

export function GameModeCard({
  index,
  title,
  subtitle,
  eyebrow,
  icon: Icon,
  iconColors,
  locked = false,
  decoration = false,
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
        className="mb-3 min-h-[82px] flex-row items-center rounded-[28px] border border-[#A96832] bg-white px-3.5 py-3"
        style={({ pressed }) => ({
          backgroundColor: '#FFFFFF',
          borderWidth: 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
          shadowColor: '#A96832',
          shadowOpacity: 0.13,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 6,
        })}
      >
        <LinearGradient colors={iconColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderColor: '#E7D7C3', borderWidth: 1 }}>
          <Icon size={22} color="#FFFFFF" strokeWidth={1.8} />
        </LinearGradient>
        <View className="ml-3.5 flex-1">
          <Text className="mb-1 text-[9px] font-bold tracking-[1.3px] text-[#A96832]">{eyebrow}</Text>
          <Text className="text-[15px] font-extrabold tracking-[-0.2px] text-[#241B14]">{title}</Text>
          <Text className="mt-0.5 text-[11px] text-[#8D8579]">{subtitle}</Text>
        </View>
        <View className={`ml-2 h-8 w-8 items-center justify-center rounded-full border ${locked ? 'border-[#CDAE8B] bg-[#F5EBDD]' : 'border-[#E7D7C3] bg-[#FBF4EA]'}`}>
          {locked ? (
            <LockKeyhole size={15} color="#A96832" strokeWidth={2.2} />
          ) : (
            <ChevronRight size={17} color="#A96832" />
          )}
        </View>
      </Pressable>
      {decoration ? (
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ height: 18, width: 210, maxWidth: '70%', marginTop: 8, marginBottom: 4, flexDirection: 'row', alignItems: 'center', alignSelf: 'center' }}
        >
          <View style={{ flex: 1, height: 1, backgroundColor: '#A96832' }} />
          <ChevronRight size={12} color="#A96832" strokeWidth={2.4} />
          <Dices size={18} color="#A96832" strokeWidth={1.8} style={{ marginHorizontal: 5 }} />
          <ChevronLeft size={12} color="#A96832" strokeWidth={2.4} />
          <View style={{ flex: 1, height: 1, backgroundColor: '#A96832' }} />
        </View>
      ) : null}
    </Animated.View>
  );
}


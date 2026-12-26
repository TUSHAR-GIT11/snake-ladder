import { useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

export const DICE_SPIN_DURATION_MS = 700;
export const DICE_TO_TOKEN_DELAY_MS = 800;

export const DICE_DOTS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

export function AnimatedDice({ value, rollKey, size = 58 }: { value: number; rollKey: number; size?: number }) {
  const spin = useSharedValue(0);

  useEffect(() => {
    if (rollKey === 0) return;
    cancelAnimation(spin);
    spin.value = 0;
    spin.value = withSequence(
      withTiming(360, { duration: 220, easing: Easing.linear }),
      withTiming(720, { duration: 480, easing: Easing.out(Easing.cubic) }),
    );
    return () => cancelAnimation(spin);
  }, [rollKey, spin]);

  const spinStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${spin.value}deg` }],
  }));
  const dotSize = size * (8 / 58);

  return (
    <Animated.View style={[{ width: size + 4, height: size + 4, alignItems: 'center', justifyContent: 'center' }, spinStyle]}>
      <LinearGradient
        colors={['#FFFDF5', '#F6F0DF', '#E8DDBF']}
        start={{ x: 0.12, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{
          width: size,
          height: size,
          borderRadius: size * (12 / 58),
          borderWidth: 1,
          borderColor: '#FFF9E6',
          padding: size * (7 / 58),
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignContent: 'space-between',
          justifyContent: 'space-between',
          shadowColor: '#000',
          shadowOpacity: 0.42,
          shadowRadius: size * (7 / 58),
          shadowOffset: { width: 0, height: size * (5 / 58) },
          elevation: 7,
        }}
      >
        {Array.from({ length: 9 }, (_, index) => (
          <Animated.View key={index} style={{ width: '29%', height: '29%', alignItems: 'center', justifyContent: 'center' }}>
            {DICE_DOTS[value].includes(index) ? (
              <Animated.View
                style={{
                  width: dotSize,
                  height: dotSize,
                  borderRadius: dotSize / 2,
                  backgroundColor: '#B52E27',
                  borderWidth: 1,
                  borderColor: '#82211D',
                }}
              />
            ) : null}
          </Animated.View>
        ))}
      </LinearGradient>
    </Animated.View>
  );
}

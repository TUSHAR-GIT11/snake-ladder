import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';

import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft } from 'lucide-react-native';

type BackButtonProps = {
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
};

export function BackButton({
  onPress,
  accessibilityLabel = 'Go back',
  disabled = false,
}: BackButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      className={`items-center justify-center rounded-full active:scale-95 active:opacity-80 ${disabled ? 'opacity-45' : ''}`}
      style={{
        width: 40,
        height: 40,
        shadowColor: '#000',
        shadowOpacity: 0.35,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      }}
    >
      <LinearGradient
        colors={['#C98A43', '#A96832', '#8C5535']}
        locations={[0, 0.62, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{
          width: 40,
          height: 40,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 20,
          borderWidth: 1,
          borderColor: '#D7B493',
        }}
      >
        <ArrowLeft size={24} color="#FFFFFF" strokeWidth={2.4} />
      </LinearGradient>
    </Pressable>
  );
}

import { Pressable, View } from 'react-native';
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
        borderWidth: 1,
        borderColor: 'rgba(244,199,107,0.32)',
        backgroundColor: 'rgba(18,79,68,0.78)',
        shadowColor: '#000',
        shadowOpacity: 0.35,
        shadowRadius: 5,
        shadowOffset: { width: 0, height: 3 },
        elevation: 5,
      }}
    >
      <ArrowLeft size={24} color="#FFF8E8" strokeWidth={2.4} />
    </Pressable>
  );
}

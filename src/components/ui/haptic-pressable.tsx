import { Pressable } from 'react-native';
import type { ComponentProps } from 'react';
import { triggerHaptic, type HapticFeedback } from '@/lib/haptics';

type HapticPressableProps = ComponentProps<typeof Pressable> & {
  hapticFeedback?: HapticFeedback;
};

const claimedPressEvents = new WeakSet<object>();

function claimPressEvent(event: unknown) {
  if (typeof event !== 'object' || event === null) return true;
  if (claimedPressEvents.has(event)) return false;

  const nativeEvent = (event as { nativeEvent?: unknown }).nativeEvent;
  if (typeof nativeEvent === 'object' && nativeEvent !== null) {
    if (claimedPressEvents.has(nativeEvent)) return false;
  }
  claimedPressEvents.add(event);
  if (typeof nativeEvent === 'object' && nativeEvent !== null) {
    claimedPressEvents.add(nativeEvent);
  }
  return true;
}

export function HapticPressable({
  onPress,
  disabled,
  hapticFeedback = 'light',
  ...props
}: HapticPressableProps) {
  return (
    <Pressable
      {...props}
      disabled={disabled}
      onPress={(event) => {
        if (!disabled && claimPressEvent(event)) void triggerHaptic(hapticFeedback);
        onPress?.(event);
      }}
    />
  );
}

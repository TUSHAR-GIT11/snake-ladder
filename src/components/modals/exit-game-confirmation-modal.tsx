import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { ActivityIndicator, Modal, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

type ExitGameConfirmationModalProps = {
  visible: boolean;
  isExiting?: boolean;
  error?: string | null;
  onContinue: () => void;
  onExit: () => void;
};

export function ExitGameConfirmationModal({
  visible,
  isExiting = false,
  error,
  onContinue,
  onExit,
}: ExitGameConfirmationModalProps) {
  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onContinue}
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36,27,20,0.42)', paddingHorizontal: 24 }}>
        <LinearGradient
          colors={['#FFFFFF', '#FDF6ED', '#F8EFE4']}
          locations={[0, 0.48, 1]}
          start={{ x: 0.1, y: 0 }}
          end={{ x: 0.9, y: 1 }}
          style={{
            width: '100%',
            maxWidth: 420,
            borderRadius: 24,
            borderWidth: 1,
            borderColor: '#D8C3A5',
            padding: 22,
            shadowColor: '#A96832',
            shadowOpacity: 0.18,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 0 },
            elevation: 16,
          }}
        >
          <Text style={{ color: '#241B14', fontSize: 20, fontWeight: '900', textAlign: 'center' }}>
            Are you sure you want to exit?
          </Text>
          <Text style={{ marginTop: 10, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
            Your current game will end. Incomplete games are not saved as completed and do not award coins.
          </Text>

          {error ? (
            <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, color: '#A96832', fontSize: 12, textAlign: 'center' }}>
              {error}
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
            <Pressable
              onPress={onContinue}
              disabled={isExiting}
              accessibilityRole="button"
              accessibilityLabel="Continue Playing"
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 52,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 14,
                borderWidth: 1.5,
                borderColor: '#D8C3A5',
                backgroundColor: '#FFFFFF',
                opacity: isExiting ? 0.72 : 1,
              }}
            >
              <Text numberOfLines={1} style={{ color: '#A96832', fontSize: 13, fontWeight: '900' }}>
                Continue Playing
              </Text>
            </Pressable>

            <Pressable
              hapticFeedback="medium"
              onPress={onExit}
              disabled={isExiting}
              accessibilityRole="button"
              accessibilityLabel="Exit Game"
              style={{
                flex: 1,
                minWidth: 0,
                minHeight: 52,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 14,
                borderWidth: 1,
                borderColor: '#A96832',
                backgroundColor: '#A96832',
                opacity: isExiting ? 0.72 : 1,
                elevation: 3,
              }}
            >
              {isExiting ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
              <Text numberOfLines={1} style={{ marginLeft: isExiting ? 8 : 0, color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>
                Exit Game
              </Text>
            </Pressable>
          </View>
        </LinearGradient>
      </View>
    </Modal>
  );
}

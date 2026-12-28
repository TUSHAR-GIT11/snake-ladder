import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { Modal, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Bot, Sparkles } from 'lucide-react-native';

export function ResumeMatchModal({ visible, onResume, onNewGame }: {
  visible: boolean;
  onResume: () => void;
  onNewGame: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onResume}>
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 24, backgroundColor: 'rgba(36,27,20,0.52)' }}>
        <LinearGradient colors={['#FFFFFF', '#FDF6ED', '#F8EFE4']} style={{ width: '100%', maxWidth: 420, alignSelf: 'center', borderRadius: 26, borderWidth: 1, borderColor: '#D8C3A5', padding: 24, shadowColor: '#A96832', shadowOpacity: 0.24, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 18 }}>
          <View style={{ width: 54, height: 54, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#FBF0DE', borderWidth: 1, borderColor: '#E7D7C3' }}>
            <Bot size={27} color="#A96832" strokeWidth={2.2} />
            <Sparkles size={14} color="#C98A43" style={{ position: 'absolute', right: -5, top: -5 }} />
          </View>
          <Text style={{ marginTop: 18, color: '#241B14', fontSize: 21, lineHeight: 27, fontWeight: '900', textAlign: 'center' }}>Do you want to resume your previous match?</Text>
          <Text style={{ marginTop: 9, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>Your unfinished challenge is ready whenever you are.</Text>
          <Pressable hapticFeedback="medium" onPress={onResume} accessibilityRole="button" accessibilityLabel="Resume previous match" style={{ height: 54, marginTop: 22, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: '#A96832', borderWidth: 1, borderColor: '#8C5535', elevation: 4 }}>
            <Text style={{ color: '#FFFFFF', fontSize: 15, fontWeight: '900' }}>Resume</Text>
          </Pressable>
          <Pressable onPress={onNewGame} accessibilityRole="button" accessibilityLabel="Discard previous match and start a new game" style={{ height: 50, marginTop: 10, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1.5, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF' }}>
            <Text style={{ color: '#A96832', fontSize: 14, fontWeight: '900' }}>New Game</Text>
          </Pressable>
        </LinearGradient>
      </View>
    </Modal>
  );
}

import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

export function HomeBackground() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['#FAF4EA', '#FDF6ED', '#F5E8D5']}
        locations={[0, 0.68, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.warmGlowTop} />
      <View style={styles.warmGlowBottom} />
      <View style={styles.upperArc} />
      <View style={styles.lowerArc} />
    </View>
  );
}

const styles = StyleSheet.create({
  warmGlowTop: {
    position: 'absolute',
    top: -150,
    right: -120,
    width: 330,
    height: 330,
    borderRadius: 165,
    backgroundColor: 'rgba(169,104,50,0.05)',
  },
  warmGlowBottom: {
    position: 'absolute',
    bottom: -175,
    left: -135,
    width: 390,
    height: 390,
    borderRadius: 195,
    backgroundColor: 'rgba(231,215,195,0.22)',
  },
  upperArc: {
    position: 'absolute',
    left: -230,
    top: '18%',
    width: 620,
    height: 220,
    borderRadius: 310,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: 'rgba(169,104,50,0.10)',
    transform: [{ rotate: '-23deg' }],
  },
  lowerArc: {
    position: 'absolute',
    right: -245,
    bottom: '14%',
    width: 640,
    height: 245,
    borderRadius: 320,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: 'rgba(169,104,50,0.08)',
    transform: [{ rotate: '-25deg' }],
  },
});

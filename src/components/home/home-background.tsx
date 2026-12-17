import { useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, View, type ViewStyle } from 'react-native';

const sparks: { left: `${number}%`; top: `${number}%`; size: number; opacity: number }[] = [
  { left: '12%', top: '12%', size: 3, opacity: 0.8 },
  { left: '76%', top: '10%', size: 2, opacity: 0.55 },
  { left: '93%', top: '24%', size: 3, opacity: 0.9 },
  { left: '6%', top: '37%', size: 2, opacity: 0.7 },
  { left: '88%', top: '46%', size: 2, opacity: 0.5 },
  { left: '17%', top: '58%', size: 3, opacity: 0.75 },
  { left: '95%', top: '66%', size: 4, opacity: 0.9 },
  { left: '8%', top: '77%', size: 3, opacity: 0.8 },
  { left: '71%', top: '84%', size: 2, opacity: 0.55 },
  { left: '28%', top: '92%', size: 2, opacity: 0.7 },
  { left: '82%', top: '95%', size: 3, opacity: 0.75 },
];

function GoldMedallion({
  size,
  style,
  motion,
  reverse = false,
}: {
  size: number;
  style: ViewStyle;
  motion: ReturnType<typeof useSharedValue<number>>;
  reverse?: boolean;
}) {
  const floatStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 500 },
      { rotateY: `${reverse ? 8 - motion.value * 16 : -8 + motion.value * 16}deg` },
      { rotateZ: `${reverse ? 8 : -8}deg` },
      { translateY: motion.value * 4 },
    ],
  }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.medallion, { width: size, height: size }, style, floatStyle]}
    >
      <View style={styles.coinExtrusion} />
      <LinearGradient
        colors={['#FFF0A8', '#DDA83F', '#A66B1D', '#F6D878']}
        locations={[0, 0.28, 0.72, 1]}
        start={{ x: 0.05, y: 0.05 }}
        end={{ x: 0.95, y: 0.95 }}
        style={styles.coinRim}
      >
        <View style={styles.coinInnerRim}>
          <LinearGradient
            colors={['#F9D96D', '#BD812A', '#E9BD52']}
            start={{ x: 0.15, y: 0 }}
            end={{ x: 0.9, y: 1 }}
            style={styles.coinFace}
          />
          <View style={styles.coinGlint} />
          <View style={styles.coinEmblem}>
            <View style={styles.coinPipTop} />
            <View style={styles.coinPipCenter} />
            <View style={styles.coinPipBottom} />
          </View>
        </View>
      </LinearGradient>
    </Animated.View>
  );
}

function TemplePillar({ style }: { style: ViewStyle }) {
  return (
    <View pointerEvents="none" style={[styles.pillar, style]}>
      <LinearGradient
        colors={['#72501F', '#E3BE68', '#84551D']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.pillarCapital}
      />
      <View style={styles.pillarCapitalLine} />
      <View style={styles.pillarShaft}>
        <LinearGradient
          colors={['#142E28', '#436050', '#A58B51', '#33493A', '#10251F']}
          locations={[0, 0.23, 0.47, 0.76, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        {[0, 1, 2].map((line) => (
          <View key={line} style={[styles.pillarFlute, { left: 10 + line * 10 }]} />
        ))}
        <View style={styles.pillarShaftHighlight} />
      </View>
      <View style={styles.pillarBaseLine} />
      <LinearGradient
        colors={['#6B471A', '#E9C974', '#A26D24']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.pillarBase}
      />
    </View>
  );
}

export function HomeBackground() {
  const motion = useSharedValue(0);
  const pulse = useSharedValue(0);

  useEffect(() => {
    motion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 4200, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [motion, pulse]);

  const glowStyle = useAnimatedStyle(() => ({
    opacity: 0.62 + pulse.value * 0.24,
    transform: [{ scale: 0.98 + pulse.value * 0.04 }],
  }));
  const sparkStyle = useAnimatedStyle(() => ({
    opacity: 0.55 + pulse.value * 0.42,
    transform: [{ translateY: -8 + motion.value * 16 }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={['#0A3B31', '#072E27', '#041F1B', '#031814']}
        locations={[0, 0.36, 0.72, 1]}
        start={{ x: 0.04, y: 0 }}
        end={{ x: 0.96, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={['rgba(25,112,78,0.2)', 'rgba(16,87,65,0.1)', 'rgba(6,39,32,0)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.centerLight}
      />
      <Animated.View pointerEvents="none" style={[styles.topLight, glowStyle]}>
        <LinearGradient
          colors={['rgba(221,173,75,0.2)', 'rgba(179,144,61,0.06)', 'rgba(179,144,61,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>
      <Animated.View pointerEvents="none" style={[styles.bottomLight, glowStyle]}>
        <LinearGradient
          colors={['rgba(34,126,91,0.23)', 'rgba(22,91,67,0.08)', 'rgba(22,91,67,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </Animated.View>

      <View style={styles.upperArcGlow} />
      <View style={styles.upperArc} />
      <View style={styles.lowerArcGlow} />
      <View style={styles.lowerArc} />

      <TemplePillar style={styles.leftPillar} />
      <TemplePillar style={styles.rightPillar} />
      <GoldMedallion size={66} style={styles.topCoin} motion={motion} />
      <GoldMedallion size={52} style={styles.rightCoin} motion={motion} reverse />
      <GoldMedallion size={48} style={styles.leftLowerCoin} motion={motion} />
      <GoldMedallion size={72} style={styles.bottomCoin} motion={motion} reverse />

      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, sparkStyle]}>
        {sparks.map((spark, index) => (
          <View
            key={index}
            style={[
              styles.spark,
              {
                left: spark.left,
                top: spark.top,
                width: spark.size,
                height: spark.size,
                borderRadius: spark.size / 2,
                opacity: spark.opacity,
              },
            ]}
          />
        ))}
      </Animated.View>
      <LinearGradient
        colors={['rgba(0,10,8,0.03)', 'rgba(0,10,8,0.1)', 'rgba(0,10,8,0.28)']}
        locations={[0, 0.66, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centerLight: {
    position: 'absolute',
    top: '15%',
    left: '5%',
    width: '90%',
    height: '68%',
    borderRadius: 400,
  },
  topLight: {
    position: 'absolute',
    top: -145,
    right: -120,
    width: 370,
    height: 370,
    borderRadius: 185,
  },
  bottomLight: {
    position: 'absolute',
    bottom: -175,
    left: -135,
    width: 410,
    height: 410,
    borderRadius: 205,
  },
  upperArcGlow: {
    position: 'absolute',
    left: -185,
    top: '18%',
    width: 610,
    height: 225,
    borderRadius: 310,
    borderWidth: 6,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255,199,88,0.11)',
    transform: [{ rotate: '-23deg' }],
  },
  upperArc: {
    position: 'absolute',
    left: -186,
    top: '19%',
    width: 600,
    height: 219,
    borderRadius: 305,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255,212,119,0.72)',
    transform: [{ rotate: '-23deg' }],
  },
  lowerArcGlow: {
    position: 'absolute',
    right: -245,
    bottom: '15%',
    width: 640,
    height: 255,
    borderRadius: 330,
    borderWidth: 7,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255,192,74,0.1)',
    transform: [{ rotate: '-25deg' }],
  },
  lowerArc: {
    position: 'absolute',
    right: -238,
    bottom: '16%',
    width: 620,
    height: 244,
    borderRadius: 320,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255,211,113,0.68)',
    transform: [{ rotate: '-25deg' }],
  },
  pillar: {
    position: 'absolute',
    width: 76,
    height: 252,
  },
  leftPillar: {
    left: -44,
    top: '27%',
    opacity: 0.78,
  },
  rightPillar: {
    right: -44,
    bottom: '21%',
    opacity: 0.78,
  },
  pillarCapital: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 76,
    height: 22,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,235,174,0.52)',
    shadowColor: '#E8BC59',
    shadowOpacity: 0.32,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  pillarCapitalLine: {
    position: 'absolute',
    zIndex: 1,
    top: 16,
    left: 5,
    width: 66,
    height: 2,
    backgroundColor: 'rgba(255,239,178,0.8)',
  },
  pillarShaft: {
    position: 'absolute',
    top: 19,
    left: 14,
    right: 14,
    bottom: 19,
    overflow: 'hidden',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(232,205,130,0.36)',
    shadowColor: '#000000',
    shadowOpacity: 0.62,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 3 },
    elevation: 5,
  },
  pillarFlute: {
    position: 'absolute',
    top: '8%',
    bottom: '8%',
    width: 1,
    backgroundColor: 'rgba(245,222,161,0.28)',
  },
  pillarShaftHighlight: {
    position: 'absolute',
    left: '42%',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: 'rgba(250,229,164,0.24)',
  },
  pillarBaseLine: {
    position: 'absolute',
    zIndex: 1,
    bottom: 19,
    left: 7,
    right: 7,
    height: 2,
    backgroundColor: 'rgba(255,235,174,0.74)',
  },
  pillarBase: {
    position: 'absolute',
    bottom: 0,
    left: -2,
    width: 80,
    height: 22,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,235,174,0.48)',
    shadowColor: '#000000',
    shadowOpacity: 0.55,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 4,
  },
  medallion: {
    position: 'absolute',
    shadowColor: '#000000',
    shadowOpacity: 0.72,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  topCoin: {
    left: '5%',
    top: '15%',
    opacity: 0.82,
  },
  rightCoin: {
    right: '4%',
    top: '34%',
    opacity: 0.72,
  },
  leftLowerCoin: {
    left: '3%',
    bottom: '27%',
    opacity: 0.68,
  },
  bottomCoin: {
    right: '5%',
    bottom: '12%',
    opacity: 0.84,
  },
  coinExtrusion: {
    position: 'absolute',
    top: 5,
    left: 2,
    right: 2,
    bottom: -1,
    borderRadius: 999,
    backgroundColor: '#68400F',
    borderWidth: 1,
    borderColor: 'rgba(255,218,115,0.58)',
  },
  coinRim: {
    flex: 1,
    padding: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#FFF0A1',
    shadowColor: '#FFCA55',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 1 },
    elevation: 5,
  },
  coinInnerRim: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: 999,
    borderWidth: 2,
    borderColor: 'rgba(128,75,18,0.72)',
  },
  coinFace: {
    ...StyleSheet.absoluteFillObject,
  },
  coinGlint: {
    position: 'absolute',
    top: '14%',
    left: '22%',
    width: '47%',
    height: 4,
    borderRadius: 4,
    backgroundColor: 'rgba(255,249,197,0.56)',
    transform: [{ rotate: '-24deg' }],
  },
  coinEmblem: {
    width: '42%',
    height: '42%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,235,151,0.7)',
    backgroundColor: 'rgba(130,79,20,0.18)',
  },
  coinPipTop: {
    position: 'absolute',
    top: '18%',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFF0AE',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 2,
  },
  coinPipCenter: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFF4C2',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.9,
    shadowRadius: 4,
    elevation: 3,
  },
  coinPipBottom: {
    position: 'absolute',
    bottom: '18%',
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFF0AE',
    shadowColor: '#FFFFFF',
    shadowOpacity: 0.8,
    shadowRadius: 3,
    elevation: 2,
  },
  spark: {
    position: 'absolute',
    backgroundColor: '#FFD476',
    shadowColor: '#FFC34D',
    shadowOpacity: 0.95,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 0 },
    elevation: 4,
  },
});

import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';

export function GameBoardIllustration() {
  const platformMotion = useSharedValue(0);
  const tokenMotion = useSharedValue(0);
  const ringMotion = useSharedValue(0);

  useEffect(() => {
    platformMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3000, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    tokenMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1800, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
    ringMotion.value = withRepeat(
      withTiming(360, { duration: 18000, easing: Easing.linear }),
      -1,
      false,
    );
  }, [platformMotion, tokenMotion, ringMotion]);

  const platformStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -platformMotion.value * 5 }],
  }));
  const tokenStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -tokenMotion.value * 7 },
      { scale: 1 + tokenMotion.value * 0.025 },
    ],
  }));
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${ringMotion.value}deg` }],
  }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="A premium floating multiplayer arena with connected player tokens"
      style={styles.illustration}
    >
      <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid meet">
        <Defs>
          <RadialGradient id="arenaGlow" cx="50%" cy="48%" rx="58%" ry="58%">
            <Stop offset="0" stopColor="#FDF6ED" stopOpacity="0.72" />
            <Stop offset="0.5" stopColor="#A96832" stopOpacity="0.16" />
            <Stop offset="1" stopColor="#FDF6ED" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="arenaGold" x1="8%" y1="0%" x2="92%" y2="100%">
            <Stop offset="0" stopColor="#FFF1B8" />
            <Stop offset="0.24" stopColor="#E0B75E" />
            <Stop offset="0.58" stopColor="#A96725" />
            <Stop offset="0.82" stopColor="#F5D991" />
            <Stop offset="1" stopColor="#FFF4BE" />
          </LinearGradient>
          <LinearGradient id="arenaGlass" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#FDF8EC" stopOpacity="0.98" />
            <Stop offset="0.5" stopColor="#EDE1C5" stopOpacity="0.9" />
            <Stop offset="1" stopColor="#CFAE72" stopOpacity="0.86" />
          </LinearGradient>
          <LinearGradient id="arenaEdge" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#A96832" />
            <Stop offset="0.58" stopColor="#A96832" />
            <Stop offset="1" stopColor="#A96832" />
          </LinearGradient>
          <RadialGradient id="emeraldCore" cx="38%" cy="28%" rx="72%" ry="72%">
            <Stop offset="0" stopColor="#71C49D" />
            <Stop offset="0.38" stopColor="#2D8064" />
            <Stop offset="0.78" stopColor="#155342" />
            <Stop offset="1" stopColor="#0A332A" />
          </RadialGradient>
          <LinearGradient id="rubyPawn" x1="20%" y1="0%" x2="80%" y2="100%">
            <Stop offset="0" stopColor="#1A5A4A" />
            <Stop offset="1" stopColor="#062F2A" />
          </LinearGradient>
          <LinearGradient id="backButtonBrown" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#C98A43" />
            <Stop offset="0.62" stopColor="#A96832" />
            <Stop offset="1" stopColor="#8C5535" />
          </LinearGradient>
        </Defs>

        <Ellipse cx="180" cy="138" rx="158" ry="112" fill="url(#arenaGlow)" />
        <Ellipse cx="180" cy="229" rx="116" ry="15" fill="#A96832" fillOpacity="0.46" />
        <Ellipse cx="180" cy="223" rx="92" ry="8" fill="#A96832" fillOpacity="0.12" />

        <G opacity="0.72">
          <Ellipse cx="180" cy="128" rx="145" ry="70" fill="none" stroke="#A96832" strokeWidth="1.2" strokeDasharray="3 8" />
          <Ellipse cx="180" cy="128" rx="116" ry="55" fill="none" stroke="#FDF6ED" strokeOpacity="0.56" strokeWidth="1" />
        </G>

        <Animated.View style={[StyleSheet.absoluteFill, ringStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 360 260">
            <Circle cx="48" cy="127" r="3.5" fill="#DDAF55" />
            <Circle cx="312" cy="127" r="3.5" fill="#DDAF55" />
            <Circle cx="180" cy="55" r="2.5" fill="#FFF0AF" />
            <Circle cx="180" cy="201" r="2.5" fill="#FFF0AF" />
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, platformStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 360 260">
            <Polygon points="72,124 180,68 288,124 180,180" fill="#A96832" fillOpacity="0.38" />
            <Polygon points="62,120 180,58 298,120 298,138 180,202 62,138" fill="url(#arenaEdge)" stroke="#8C5535" strokeWidth="2" />
            <Polygon points="62,120 180,58 298,120 180,184" fill="url(#arenaGlass)" stroke="url(#arenaGold)" strokeWidth="3" strokeLinejoin="round" />
            <Polygon points="62,120 180,184 180,202 62,138" fill="#FDF6ED" stroke="#A96832" strokeWidth="1.5" />
            <Polygon points="180,184 298,120 298,138 180,202" fill="#FDF6ED" stroke="#A96832" strokeWidth="1.5" />

            <G fill="none" stroke="#A96832" strokeOpacity="0.24" strokeWidth="1">
              <Path d="M91 105 209 169M120 90l118 64M149 74l118 64M91 135l118-64M120 151l118-64M149 167l118-64" />
            </G>

            <Polygon points="180,82 262,120 180,158 98,120" fill="#F6ECD3" fillOpacity="0.18" stroke="#FFF6CC" strokeOpacity="0.42" strokeWidth="1" />
            <Polygon points="180,94 241,120 180,146 119,120" fill="url(#emeraldCore)" stroke="url(#arenaGold)" strokeWidth="2" />
            <Polygon points="180,102 228,122 180,142 132,122" fill="#EEF0D0" fillOpacity="0.86" stroke="#FFF6CB" strokeWidth="1" />

            <G>
              <Path d="M95 120c18-22 43-33 78-34" fill="none" stroke="#A96832" strokeOpacity="0.22" strokeWidth="7" strokeLinecap="round" />
              <Path d="M95 120c18-22 43-33 78-34" fill="none" stroke="url(#arenaGold)" strokeWidth="2" strokeLinecap="round" />
              <Path d="M265 120c-18-22-43-33-78-34" fill="none" stroke="#A96832" strokeOpacity="0.22" strokeWidth="7" strokeLinecap="round" />
              <Path d="M265 120c-18-22-43-33-78-34" fill="none" stroke="url(#arenaGold)" strokeWidth="2" strokeLinecap="round" />
            </G>
          </Svg>
        </Animated.View>

        <Animated.View style={[StyleSheet.absoluteFill, tokenStyle]} pointerEvents="none">
          <Svg width="100%" height="100%" viewBox="0 0 360 260">
            <G>
              <Ellipse cx="180" cy="101" rx="34" ry="12" fill="#A96832" fillOpacity="0.22" />
              <Polygon points="180,48 204,62 204,93 180,107 156,93 156,62" fill="#A96832" fillOpacity="0.18" />
              <Polygon points="180,42 205,57 205,88 180,103 155,88 155,57" fill="url(#arenaGold)" stroke="#FFF1AD" strokeWidth="1.5" />
              <Polygon points="180,49 198,60 198,84 180,95 162,84 162,60" fill="url(#emeraldCore)" stroke="#D6E7B4" strokeOpacity="0.58" />
              <Circle cx="180" cy="71" r="10" fill="#FFF5CA" stroke="#E7C769" strokeWidth="1.5" />
              <Circle cx="180" cy="71" r="5" fill="#A96832" />
              <Circle cx="176.5" cy="67.5" r="1.8" fill="#FFF8DC" />
            </G>

            <G>
              <Ellipse cx="93" cy="122" rx="26" ry="9" fill="#A96832" fillOpacity="0.18" />
              <Circle cx="93" cy="103" r="20" fill="url(#arenaGold)" stroke="#FFF2B4" strokeWidth="1.5" />
              <Circle cx="93" cy="103" r="14" fill="#FFF8E8" />
              <Circle cx="93" cy="99" r="5" fill="#A96832" />
              <Path d="M82 112c2-7 6-10 11-10s9 3 11 10" fill="#C98A43" />
            </G>

            <G>
              <Ellipse cx="267" cy="122" rx="26" ry="9" fill="#A96832" fillOpacity="0.18" />
              <Circle cx="267" cy="103" r="20" fill="url(#arenaGold)" stroke="#FFF2B4" strokeWidth="1.5" />
              <Circle cx="267" cy="103" r="14" fill="#FFF8E8" />
              <Circle cx="267" cy="99" r="5" fill="#C98A43" />
              <Path d="M256 112c2-7 6-10 11-10s9 3 11 10" fill="url(#rubyPawn)" />
            </G>
          </Svg>
        </Animated.View>

        <G>
          <Path d="M138 35v10M133 40h10" stroke="#FFF0A3" strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M301 79v8M297 83h8" stroke="#E7C769" strokeWidth="1.5" strokeLinecap="round" />
          <Circle cx="58" cy="64" r="2" fill="#E7C769" />
          <Circle cx="320" cy="159" r="2" fill="#FFF0A3" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  illustration: {
    alignSelf: 'center',
    height: 250,
    maxWidth: 420,
    overflow: 'hidden',
    width: '100%',
  },
});

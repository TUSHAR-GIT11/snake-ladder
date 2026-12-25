import { useEffect } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Crown, Leaf } from 'lucide-react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

const tileColors = ['#FDF6ED', '#FFFFFF', '#E9DDCD', '#FBF8F2', '#DCCBB5', '#F1E7D8'];
const boardTiles = Array.from({ length: 36 }, (_, index) => index);
const snakePoints = [
  { x: 0.77, y: 0.25 }, { x: 0.69, y: 0.33 }, { x: 0.74, y: 0.41 },
  { x: 0.62, y: 0.48 }, { x: 0.59, y: 0.58 }, { x: 0.48, y: 0.66 },
  { x: 0.41, y: 0.76 },
];

function Snake() {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {snakePoints.slice(0, -1).map((point, index) => {
        const next = snakePoints[index + 1];
        const dx = next.x - point.x;
        const dy = next.y - point.y;
        const angle = Math.atan2(dy, dx) * (180 / Math.PI);
        return (
          <View
            key={`body-${index}`}
            style={[
              styles.snakeBody,
              {
                left: `${(point.x + next.x) * 50}%`,
                top: `${(point.y + next.y) * 50}%`,
                width: '14%',
                transform: [{ translateX: -17 }, { rotate: `${angle}deg` }],
                backgroundColor: index % 2 === 0 ? '#80583D' : '#A96832',
              },
            ]}
          />
        );
      })}
      <View style={[styles.snakeHead, { left: '72%', top: '18%' }]}>
        <View style={styles.snakeEye} /><View style={[styles.snakeEye, { right: 5 }]} />
        <View style={styles.snakeSmile} />
      </View>
      <View style={[styles.snakeTail, { left: '38%', top: '73%' }]} />
    </View>
  );
}

function Ladder({ style }: { style: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[styles.ladder, style]}>
      <View style={styles.ladderRail} />
      <View style={[styles.ladderRail, { right: 0, left: undefined }]} />
      {[0, 1, 2, 3, 4, 5].map((step) => (
        <View key={step} style={[styles.ladderRung, { top: `${step * 17}%` }]} />
      ))}
    </View>
  );
}

function GameBoard() {
  return (
    <View style={styles.boardPerspective}>
      <LinearGradient colors={['#3D291B', '#80583D', '#39271B']} style={styles.boardExtrusion} />
      <View style={styles.boardFrame}>
        <View style={styles.boardWoodRim}>
          <View style={styles.boardGrid}>
            {boardTiles.map((tile) => {
              const row = Math.floor(tile / 6);
              const col = tile % 6;
              const number = row % 2 === 0 ? row * 6 + (6 - col) : row * 6 + col + 1;
              return (
                <View key={tile} style={[styles.tile, { backgroundColor: tileColors[(row + col) % tileColors.length] }]}>
                  <Text style={styles.tileNumber}>{number}</Text>
                </View>
              );
            })}
            <Snake />
            <Ladder style={{ left: '22%', top: '17%', transform: [{ rotate: '-35deg' }] }} />
            <Ladder style={{ left: '53%', top: '4%', transform: [{ rotate: '28deg' }] }} />
            <View style={[styles.playerToken, { left: '19%', top: '65%' }]}>
              <View style={styles.tokenBase} />
              <View style={styles.tokenBody} />
              <View style={styles.tokenHead} />
            </View>
            <View style={[styles.playerToken, { left: '78%', top: '70%' }]}>
              <View style={[styles.tokenBase, styles.ivoryTokenBase]} />
              <View style={[styles.tokenBody, styles.ivoryTokenBody]} />
              <View style={[styles.tokenHead, styles.ivoryTokenHead]} />
            </View>
          </View>
        </View>
      </View>
    </View>
  );
}

function Dice({ style }: { style: object }) {
  return (
    <Animated.View style={[styles.dice, style]}>
      <View style={styles.diceFace}>
        <View style={[styles.pip, { left: 5, top: 5 }]} />
        <View style={[styles.pip, { right: 5, top: 5 }]} />
        <View style={[styles.pip, { left: 5, bottom: 5 }]} />
        <View style={[styles.pip, { right: 5, bottom: 5 }]} />
        <View style={[styles.pip, { left: '50%', top: '50%', marginLeft: -2.5, marginTop: -2.5 }]} />
      </View>
    </Animated.View>
  );
}

export function HomeGameBanner() {
  const boardMotion = useSharedValue(0);
  const diceMotion = useSharedValue(0);
  const glowMotion = useSharedValue(0);

  useEffect(() => {
    boardMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 3200, easing: Easing.inOut(Easing.sin) }),
      ), -1, false,
    );
    diceMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1750, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1750, easing: Easing.inOut(Easing.ease) }),
      ), -1, false,
    );
    glowMotion.value = withRepeat(
      withSequence(withTiming(1, { duration: 2400 }), withTiming(0, { duration: 2400 })), -1, false,
    );
  }, [boardMotion, diceMotion, glowMotion]);

  const boardStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -boardMotion.value * 3 }, { rotateZ: `${-8 + boardMotion.value * 1.2}deg` }, { perspective: 850 }, { rotateX: '34deg' }] }));
  const diceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -diceMotion.value * 7 }, { rotateZ: `${-12 + diceMotion.value * 24}deg` }] }));
  const secondDiceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -diceMotion.value * 5 }, { rotateZ: `${12 - diceMotion.value * 18}deg` }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: 0.28 + glowMotion.value * 0.28, transform: [{ scale: 0.9 + glowMotion.value * 0.16 }] }));

  return (
    <View style={styles.banner}>
      <View style={styles.bannerFrame}>
        <View style={styles.bannerInner}>
          <LinearGradient colors={['#FFFFFF', '#FDF6ED', '#FFFFFF']} locations={[0, 0.58, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Animated.View pointerEvents="none" style={[styles.ambientGlow, glowStyle]} />
          <View style={styles.brownArc} />
          <View style={styles.brownArcInner} />
          <View pointerEvents="none" style={styles.leafAccent}>
            <Leaf size={18} color="#A96832" strokeWidth={1.5} />
          </View>
          <View style={styles.bannerCopy}>
            <View style={styles.kickerLine}>
              <Crown size={12} color="#A96832" strokeWidth={1.8} />
              <Text style={styles.kicker}>THE CLASSIC GAME</Text>
            </View>
            <Text style={styles.title}>SNAKES</Text>
            <Text style={styles.ampersand}>&</Text>
            <Text style={styles.title}>LADDERS</Text>
            <View style={styles.titleRule} />
            <Text style={styles.tagline}>Every roll tells a story</Text>
          </View>
          <Animated.View pointerEvents="none" style={[styles.boardPlacement, boardStyle]}>
            <GameBoard />
          </Animated.View>
          <View style={styles.dicePlacement}>
            <Dice style={diceStyle} />
            <Dice style={[secondDiceStyle, { marginLeft: -6, marginTop: 14 }]} />
          </View>
          <View style={styles.sparkOne} /><View style={styles.sparkTwo} /><View style={styles.sparkThree} />
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { height: 230, marginHorizontal: 7, borderRadius: 26, backgroundColor: '#D8C3A5', padding: 2, shadowColor: '#80583D', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  bannerFrame: { flex: 1, borderRadius: 23, padding: 3, borderWidth: 1, borderColor: '#E7D7C3', backgroundColor: '#D8C3A5' },
  bannerInner: { flex: 1, overflow: 'hidden', borderRadius: 18, borderWidth: 1, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF' },
  ambientGlow: { position: 'absolute', width: 250, height: 250, borderRadius: 140, backgroundColor: '#E7D7C3', right: -55, top: -110 },
  brownArc: { position: 'absolute', width: 420, height: 210, borderRadius: 220, borderWidth: 1, borderColor: 'rgba(169,104,50,0.16)', right: -190, bottom: -119, transform: [{ rotate: '-18deg' }] },
  brownArcInner: { position: 'absolute', width: 365, height: 180, borderRadius: 190, borderWidth: 1, borderColor: 'rgba(169,104,50,0.10)', right: -158, bottom: -100, transform: [{ rotate: '-18deg' }] },
  leafAccent: { position: 'absolute', right: 9, top: 8, opacity: 0.48, transform: [{ rotate: '28deg' }] },
  bannerCopy: { position: 'absolute', left: 14, top: 38, zIndex: 2 },
  kickerLine: { flexDirection: 'row', alignItems: 'center', marginBottom: 7, gap: 4 },
  kicker: { color: '#A96832', fontSize: 7, fontWeight: '800', letterSpacing: 1.5 },
  title: { color: '#241B14', fontFamily: 'serif', fontSize: 19, lineHeight: 21, fontWeight: '900', letterSpacing: 1.3, textShadowColor: 'rgba(255,255,255,0.8)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 1 },
  ampersand: { color: '#A96832', fontFamily: 'serif', fontSize: 14, lineHeight: 16, fontWeight: '700', marginLeft: 2 },
  titleRule: { width: 67, height: 1.5, backgroundColor: '#A96832', marginTop: 8, marginBottom: 6 },
  tagline: { color: '#6F4A2D', fontSize: 11, fontWeight: '600', letterSpacing: 0.15 },
  boardPlacement: { position: 'absolute', width: '65%', height: 176, right: -12, top: 27 },
  boardPerspective: { flex: 1, padding: 5 },
  boardExtrusion: { position: 'absolute', left: 13, right: 5, top: 15, bottom: -1, borderRadius: 10, borderWidth: 1, borderColor: '#39271B', shadowColor: '#39271B', shadowOpacity: 0.35, shadowRadius: 7, shadowOffset: { width: 0, height: 6 }, elevation: 7 },
  boardFrame: { flex: 1, padding: 5, borderRadius: 9, borderWidth: 1.5, borderColor: '#D8C3A5', backgroundColor: '#E7D7C3', shadowColor: '#80583D', shadowOpacity: 0.22, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 5 },
  boardWoodRim: { flex: 1, padding: 3, borderRadius: 5, borderWidth: 1, borderColor: '#80583D', backgroundColor: '#A96832' },
  boardGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: 3, borderWidth: 1, borderColor: '#D8C3A5' },
  tile: { width: `${100 / 6}%`, height: `${100 / 6}%`, borderWidth: 0.55, borderColor: 'rgba(91,63,34,0.38)', alignItems: 'flex-start', justifyContent: 'flex-start', paddingLeft: 2, paddingTop: 1 },
  tileNumber: { fontSize: 6, fontWeight: '800', color: 'rgba(67,46,25,0.72)' },
  playerToken: { position: 'absolute', width: 15, height: 22, alignItems: 'center', justifyContent: 'flex-end' },
  tokenBase: { position: 'absolute', bottom: 0, width: 15, height: 5, borderRadius: 5, backgroundColor: '#39271B', borderWidth: 1, borderColor: '#D8C3A5', shadowColor: '#39271B', shadowOpacity: 0.4, shadowRadius: 2, elevation: 3 },
  tokenBody: { position: 'absolute', bottom: 3, width: 9, height: 12, borderTopLeftRadius: 5, borderTopRightRadius: 5, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: '#80583D', borderWidth: 0.8, borderColor: '#E7D7C3' },
  tokenHead: { position: 'absolute', top: 0, width: 7, height: 7, borderRadius: 4, backgroundColor: '#A96832', borderWidth: 0.8, borderColor: '#FDF6ED' },
  ivoryTokenBase: { backgroundColor: '#8D8579', borderColor: '#FFFFFF' },
  ivoryTokenBody: { backgroundColor: '#D8C3A5', borderColor: '#FFFFFF' },
  ivoryTokenHead: { backgroundColor: '#FDF6ED', borderColor: '#D8C3A5' },
  snakeBody: { position: 'absolute', height: 8, marginTop: -4, borderRadius: 8, borderWidth: 1.2, borderColor: '#E7D7C3', shadowColor: '#39271B', shadowOpacity: 0.28, shadowRadius: 2, elevation: 3 },
  snakeHead: { position: 'absolute', width: 16, height: 13, borderRadius: 8, backgroundColor: '#A96832', borderWidth: 1.3, borderColor: '#E7D7C3', transform: [{ rotate: '-20deg' }], shadowColor: '#39271B', shadowOpacity: 0.28, shadowRadius: 3, elevation: 3 },
  snakeEye: { position: 'absolute', top: 2, left: 4, width: 3, height: 3, borderRadius: 2, backgroundColor: '#FFFFFF', borderWidth: 0.5, borderColor: '#39271B' },
  snakeSmile: { position: 'absolute', right: -4, top: 7, width: 6, height: 1, backgroundColor: '#80583D', transform: [{ rotate: '-20deg' }] },
  snakeTail: { position: 'absolute', width: 5, height: 8, borderRadius: 4, backgroundColor: '#80583D', transform: [{ rotate: '35deg' }] },
  ladder: { position: 'absolute', width: 27, height: 84 },
  ladderRail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, borderRadius: 3, borderWidth: 1, borderColor: '#FDF6ED', backgroundColor: '#80583D', shadowColor: '#39271B', shadowOpacity: 0.25, shadowRadius: 2, elevation: 2 },
  ladderRung: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 3, borderWidth: 0.8, borderColor: '#FDF6ED', backgroundColor: '#A96832', shadowColor: '#39271B', shadowOpacity: 0.22, shadowRadius: 2, elevation: 2 },
  dicePlacement: { position: 'absolute', left: '36%', bottom: 15, flexDirection: 'row', alignItems: 'center' },
  dice: { width: 38, height: 38, padding: 4, borderRadius: 9, backgroundColor: '#A96832', borderWidth: 1.2, borderTopColor: '#FDF6ED', borderLeftColor: '#E7D7C3', borderRightColor: '#80583D', borderBottomColor: '#39271B', shadowColor: '#39271B', shadowOpacity: 0.35, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  diceFace: { flex: 1, borderRadius: 5, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#FDF6ED', shadowColor: '#80583D', shadowOpacity: 0.18, shadowRadius: 2, shadowOffset: { width: 1, height: 1 }, elevation: 1 },
  pip: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#A96832', borderWidth: 0.5, borderColor: '#80583D', shadowColor: '#39271B', shadowOpacity: 0.25, shadowRadius: 1, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  sparkOne: { position: 'absolute', top: 27, left: '44%', width: 3, height: 3, borderRadius: 2, backgroundColor: '#D8C3A5', opacity: 0.5 },
  sparkTwo: { position: 'absolute', top: 65, right: '7%', width: 3, height: 3, borderRadius: 2, backgroundColor: '#D8C3A5', opacity: 0.5 },
  sparkThree: { position: 'absolute', bottom: 35, left: '28%', width: 2, height: 2, borderRadius: 2, backgroundColor: '#D8C3A5', opacity: 0.5 },
});

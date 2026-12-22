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
import { StyleSheet, Text, View } from 'react-native';

const tileColors = ['#D6AE64', '#16685A', '#E0C68B', '#1B7562', '#BE7545', '#E7D2A0'];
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
                backgroundColor: index % 2 === 0 ? '#2AA37C' : '#258D6F',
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

function Ladder() {
  return (
    <View pointerEvents="none" style={styles.ladder}>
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
      <View style={styles.boardExtrusion} />
      <View style={styles.boardFrame}>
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
          <View style={[styles.ladder, { left: '22%', top: '17%', transform: [{ rotate: '-35deg' }] }]}>
            <Ladder />
          </View>
          <View style={[styles.ladder, { left: '53%', top: '4%', transform: [{ rotate: '28deg' }] }]}>
            <Ladder />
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
      <LinearGradient colors={['#071E19', '#0D3B30', '#0C2D26', '#061A17']} locations={[0, 0.43, 0.75, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents="none" style={[styles.ambientGlow, glowStyle]} />
      <View style={styles.goldArc} />
      <View style={styles.goldArcInner} />
      <View style={styles.bannerCopy}>
        <Text style={styles.kicker}>THE CLASSIC GAME</Text>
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
  );
}

const styles = StyleSheet.create({
  banner: { height: 218, overflow: 'hidden', backgroundColor: '#071E19' },
  ambientGlow: { position: 'absolute', width: 250, height: 250, borderRadius: 140, backgroundColor: '#C49743', right: -48, top: -100 },
  goldArc: { position: 'absolute', width: 420, height: 210, borderRadius: 220, borderWidth: 1, borderColor: 'rgba(225,186,105,0.35)', right: -190, bottom: -119, transform: [{ rotate: '-18deg' }] },
  goldArcInner: { position: 'absolute', width: 365, height: 180, borderRadius: 190, borderWidth: 1, borderColor: 'rgba(225,186,105,0.18)', right: -158, bottom: -100, transform: [{ rotate: '-18deg' }] },
  bannerCopy: { position: 'absolute', left: 19, top: 40, zIndex: 2 },
  kicker: { color: '#D5B76F', fontSize: 8, fontWeight: '800', letterSpacing: 2.1, marginBottom: 8 },
  title: { color: '#F8E9C5', fontSize: 18, lineHeight: 20, fontWeight: '900', letterSpacing: 1.7, textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 5 },
  ampersand: { color: '#CFA653', fontSize: 13, lineHeight: 16, fontWeight: '700', marginLeft: 2 },
  titleRule: { width: 66, height: 1, backgroundColor: '#C69B4A', marginTop: 9, marginBottom: 6 },
  tagline: { color: '#C3CFC2', fontSize: 9, letterSpacing: 0.4 },
  boardPlacement: { position: 'absolute', width: '74%', height: 176, right: -19, top: 23 },
  boardPerspective: { flex: 1, padding: 5 },
  boardExtrusion: { position: 'absolute', left: 12, right: 5, top: 13, bottom: -1, backgroundColor: '#63421F', borderRadius: 9, borderWidth: 2, borderColor: '#9E743B' },
  boardFrame: { flex: 1, padding: 5, borderRadius: 8, borderWidth: 2, borderColor: '#E3C175', backgroundColor: '#7C5B2D', shadowColor: '#E3B853', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 7 },
  boardGrid: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', overflow: 'hidden', borderRadius: 3, borderWidth: 1, borderColor: '#B58A48' },
  tile: { width: `${100 / 6}%`, height: `${100 / 6}%`, borderWidth: 0.6, borderColor: 'rgba(64,43,25,0.45)', alignItems: 'flex-start', justifyContent: 'flex-start', paddingLeft: 2, paddingTop: 1 },
  tileNumber: { fontSize: 6, fontWeight: '800', color: 'rgba(27,35,27,0.64)' },
  snakeBody: { position: 'absolute', height: 8, marginTop: -4, borderRadius: 8, borderWidth: 1.2, borderColor: '#A8C978', shadowColor: '#05261D', shadowOpacity: 0.65, shadowRadius: 2, elevation: 3 },
  snakeHead: { position: 'absolute', width: 16, height: 13, borderRadius: 8, backgroundColor: '#258D6F', borderWidth: 1.3, borderColor: '#B8D181', transform: [{ rotate: '-20deg' }], shadowColor: '#05261D', shadowOpacity: 0.6, shadowRadius: 3, elevation: 3 },
  snakeEye: { position: 'absolute', top: 2, left: 4, width: 3, height: 3, borderRadius: 2, backgroundColor: '#F8EAC2', borderWidth: 0.5, borderColor: '#263C2D' },
  snakeSmile: { position: 'absolute', right: -4, top: 7, width: 6, height: 1, backgroundColor: '#D66B62', transform: [{ rotate: '-20deg' }] },
  snakeTail: { position: 'absolute', width: 5, height: 8, borderRadius: 4, backgroundColor: '#218168', transform: [{ rotate: '35deg' }] },
  ladder: { position: 'absolute', width: 27, height: 84 },
  ladderRail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, borderRadius: 3, borderWidth: 1, borderColor: '#FFF0BC', backgroundColor: '#C9943C', shadowColor: '#492B0D', shadowOpacity: 0.7, shadowRadius: 2, elevation: 3 },
  ladderRung: { position: 'absolute', left: 0, right: 0, height: 4, borderRadius: 3, borderWidth: 0.8, borderColor: '#FFF0BC', backgroundColor: '#D9AC56', shadowColor: '#492B0D', shadowOpacity: 0.6, shadowRadius: 2, elevation: 2 },
  dicePlacement: { position: 'absolute', left: '36%', bottom: 15, flexDirection: 'row', alignItems: 'center' },
  dice: { width: 38, height: 38, padding: 4, borderRadius: 9, backgroundColor: '#B9A57D', borderWidth: 1, borderTopColor: '#FFF9E9', borderLeftColor: '#F8EFD9', borderRightColor: '#786443', borderBottomColor: '#655337', shadowColor: '#000', shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  diceFace: { flex: 1, borderRadius: 5, backgroundColor: '#FFF9E9', borderWidth: 1, borderColor: '#FFFFFF', shadowColor: '#6B5738', shadowOpacity: 0.22, shadowRadius: 2, shadowOffset: { width: 1, height: 1 }, elevation: 1 },
  pip: { position: 'absolute', width: 5, height: 5, borderRadius: 3, backgroundColor: '#7F2522', borderWidth: 0.5, borderColor: '#541714', shadowColor: '#3D1915', shadowOpacity: 0.45, shadowRadius: 1, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  sparkOne: { position: 'absolute', top: 27, left: '44%', width: 3, height: 3, borderRadius: 2, backgroundColor: '#F2D18A', shadowColor: '#E9B852', shadowOpacity: 1, shadowRadius: 7, elevation: 3 },
  sparkTwo: { position: 'absolute', top: 65, right: '7%', width: 3, height: 3, borderRadius: 2, backgroundColor: '#F2D18A', shadowColor: '#E9B852', shadowOpacity: 1, shadowRadius: 7, elevation: 3 },
  sparkThree: { position: 'absolute', bottom: 35, left: '28%', width: 2, height: 2, borderRadius: 2, backgroundColor: '#F2D18A', shadowColor: '#E9B852', shadowOpacity: 1, shadowRadius: 5, elevation: 3 },
});

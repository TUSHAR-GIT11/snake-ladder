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
  Text as SvgText,
} from 'react-native-svg';

const boardCorners = [
  { x: 54, y: 145 },
  { x: 180, y: 80 },
  { x: 310, y: 145 },
  { x: 180, y: 210 },
];

const boardNumbers = [
  98, null, null, null,
  null, 83, 64, null,
  null, 42, null, null,
  21, 1, null, null,
];

const tileColors = ['#17664B', '#D6B764', '#238058', '#F3D889'];

function interpolatePoint(start: typeof boardCorners[number], end: typeof boardCorners[number], amount: number) {
  return {
    x: start.x + (end.x - start.x) * amount,
    y: start.y + (end.y - start.y) * amount,
  };
}

function boardPoint(column: number, row: number) {
  const amount = column / 4;
  const top = interpolatePoint(boardCorners[0], boardCorners[1], amount);
  const bottom = interpolatePoint(boardCorners[3], boardCorners[2], amount);
  return interpolatePoint(top, bottom, row / 4);
}

function BoardTiles() {
  return (
    <G>
      {boardNumbers.map((number, index) => {
        const row = Math.floor(index / 4);
        const column = index % 4;
        const topLeft = boardPoint(column, row);
        const topRight = boardPoint(column + 1, row);
        const bottomRight = boardPoint(column + 1, row + 1);
        const bottomLeft = boardPoint(column, row + 1);
        const center = boardPoint(column + 0.5, row + 0.5);

        return (
          <G key={`tile-${index}`}>
            <Polygon
              points={`${topLeft.x},${topLeft.y} ${topRight.x},${topRight.y} ${bottomRight.x},${bottomRight.y} ${bottomLeft.x},${bottomLeft.y}`}
              fill={tileColors[(row + column) % tileColors.length]}
              stroke="#C9A957"
              strokeOpacity={0.78}
              strokeWidth={1.3}
            />
            {number !== null && (
              <SvgText
                x={center.x}
                y={center.y + 4}
                fill="#FFF1B6"
                fontSize="11"
                fontWeight="bold"
                textAnchor="middle"
              >
                {number}
              </SvgText>
            )}
          </G>
        );
      })}
    </G>
  );
}

function Dice() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 90 90">
      <Defs>
        <LinearGradient id="diceTop" x1="10%" y1="0%" x2="85%" y2="100%">
          <Stop offset="0" stopColor="#FFF9DF" />
          <Stop offset="0.58" stopColor="#F4D783" />
          <Stop offset="1" stopColor="#D69A32" />
        </LinearGradient>
        <LinearGradient id="diceSide" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#E2AD45" />
          <Stop offset="1" stopColor="#9F5C17" />
        </LinearGradient>
        <RadialGradient id="pip" cx="30%" cy="24%" rx="75%" ry="80%">
          <Stop offset="0" stopColor="#A85B16" />
          <Stop offset="1" stopColor="#60300D" />
        </RadialGradient>
      </Defs>
      <Ellipse cx="47" cy="79" rx="28" ry="5" fill="#00140F" fillOpacity="0.52" />
      <Path d="M12 30 48 11l30 14-35 20z" fill="#FFF0BA" fillOpacity="0.4" />
      <Path d="m13 29 31 16v34L13 62z" fill="url(#diceSide)" stroke="#FFE7A0" strokeWidth="1.5" />
      <Path d="m44 45 34-20v35L44 79z" fill="#B56D20" stroke="#EEC56F" strokeWidth="1.5" />
      <Path d="m13 29 35-20 30 16-34 20z" fill="url(#diceTop)" stroke="#FFF4C7" strokeWidth="2" />
      <G fill="url(#pip)">
        <Ellipse cx="32" cy="23" rx="3.7" ry="4.4" transform="rotate(58 32 23)" />
        <Ellipse cx="48" cy="15" rx="3.7" ry="4.4" transform="rotate(58 48 15)" />
        <Ellipse cx="48" cy="32" rx="3.7" ry="4.4" transform="rotate(58 48 32)" />
        <Ellipse cx="63" cy="24" rx="3.7" ry="4.4" transform="rotate(58 63 24)" />
        <Ellipse cx="23" cy="42" rx="3.7" ry="4.4" transform="rotate(-24 23 42)" />
        <Ellipse cx="34" cy="53" rx="3.7" ry="4.4" transform="rotate(-24 34 53)" />
        <Ellipse cx="23" cy="59" rx="3.7" ry="4.4" transform="rotate(-24 23 59)" />
        <Ellipse cx="61" cy="47" rx="3.7" ry="4.4" transform="rotate(24 61 47)" />
        <Ellipse cx="61" cy="62" rx="3.7" ry="4.4" transform="rotate(24 61 62)" />
      </G>
      <Path d="m19 30 23 12" stroke="#FFF9E5" strokeOpacity="0.72" strokeWidth="2" strokeLinecap="round" />
    </Svg>
  );
}

export function GameBoardIllustration() {
  const boardMotion = useSharedValue(0);
  const diceMotion = useSharedValue(0);

  useEffect(() => {
    boardMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
        withTiming(0, { duration: 2800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
      false,
    );
    diceMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1700, easing: Easing.inOut(Easing.ease) }),
      ),
      -1,
      false,
    );
  }, [boardMotion, diceMotion]);

  const boardStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -boardMotion.value * 3 }],
  }));
  const diceStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -diceMotion.value * 8 },
      { rotateZ: `${-8 + diceMotion.value * 16}deg` },
      { rotateX: `${diceMotion.value * 8}deg` },
    ],
  }));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="A 3D golden Snakes and Ladders board with a ladder, snake, and floating dice"
      style={styles.illustration}
    >
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, boardStyle]}>
        <Svg width="100%" height="100%" viewBox="0 0 360 260" preserveAspectRatio="xMidYMid meet">
          <Defs>
            <RadialGradient id="boardGlow" cx="50%" cy="62%" rx="55%" ry="52%">
              <Stop offset="0" stopColor="#D9A83F" stopOpacity="0.24" />
              <Stop offset="1" stopColor="#D9A83F" stopOpacity="0" />
            </RadialGradient>
            <LinearGradient id="boardGold" x1="8%" y1="0%" x2="90%" y2="100%">
              <Stop offset="0" stopColor="#FFF3AD" />
              <Stop offset="0.26" stopColor="#F0BC4A" />
              <Stop offset="0.64" stopColor="#A96019" />
              <Stop offset="0.88" stopColor="#F4CC62" />
              <Stop offset="1" stopColor="#FFEBA0" />
            </LinearGradient>
            <LinearGradient id="snakeGreen" x1="15%" y1="0%" x2="84%" y2="100%">
              <Stop offset="0" stopColor="#C6E66A" />
              <Stop offset="0.26" stopColor="#55BD47" />
              <Stop offset="0.68" stopColor="#187735" />
              <Stop offset="1" stopColor="#0A482C" />
            </LinearGradient>
            <LinearGradient id="snakeBelly" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0" stopColor="#FFE59A" />
              <Stop offset="0.55" stopColor="#DCA943" />
              <Stop offset="1" stopColor="#FFE69B" />
            </LinearGradient>
          </Defs>

          <Ellipse cx="180" cy="148" rx="168" ry="104" fill="url(#boardGlow)" />
          <Ellipse cx="180" cy="225" rx="116" ry="14" fill="#00140F" fillOpacity="0.72" />
          <Ellipse
            cx="180"
            cy="192"
            rx="150"
            ry="44"
            fill="none"
            stroke="url(#boardGold)"
            strokeOpacity="0.92"
            strokeWidth="3"
          />
          <Ellipse
            cx="180"
            cy="193"
            rx="133"
            ry="34"
            fill="none"
            stroke="#FFE18A"
            strokeOpacity="0.38"
            strokeWidth="1.5"
          />

          <Path
            d="m54 145 126-65 130 65v17l-130 66L54 162z"
            fill="#634015"
            stroke="#9D691E"
            strokeWidth="2"
          />
          <Path
            d="m54 145 126-65 130 65-130 66z"
            fill="#0B4935"
            stroke="url(#boardGold)"
            strokeWidth="5"
            strokeLinejoin="round"
          />
          <BoardTiles />
          <Path
            d="m54 145 126-65 130 65-130 66z"
            fill="none"
            stroke="url(#boardGold)"
            strokeWidth="4"
            strokeLinejoin="round"
          />

          <G fill="none" strokeLinecap="round" strokeLinejoin="round">
            <Path d="m90 157 27 14m-8-45 27 15" stroke="#60340F" strokeWidth="13" />
            <Path d="m90 157 27 14m-8-45 27 15" stroke="url(#boardGold)" strokeWidth="8" />
            <Path d="m93 150 22-38m-4 42 23-39m-20 16 22 13m-14-26 22 14" stroke="#62360F" strokeWidth="7" />
            <Path d="m93 147 22-38m-4 42 23-39m-20 16 22 13m-14-26 22 14" stroke="url(#boardGold)" strokeWidth="4.5" />
            <Path d="m93 147 22-38m-4 42 23-39m-20 16 22 13m-14-26 22 14" stroke="#FFF1B7" strokeOpacity="0.72" strokeWidth="1.2" />
          </G>

          <Path
            d="M214 189c-18-11 0-22 19-33 21-12 37-22 33-38-3-13-17-20-30-14"
            fill="none"
            stroke="#073D2B"
            strokeWidth="22"
            strokeLinecap="round"
          />
          <Path
            d="M214 189c-18-11 0-22 19-33 21-12 37-22 33-38-3-13-17-20-30-14"
            fill="none"
            stroke="url(#snakeGreen)"
            strokeWidth="17"
            strokeLinecap="round"
          />
          <Path
            d="M214 189c-9-6-9-11-2-17 8-7 21-12 31-20"
            fill="none"
            stroke="url(#snakeBelly)"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <Ellipse
            cx="239"
            cy="100"
            rx="17"
            ry="12"
            transform="rotate(-28 239 100)"
            fill="url(#snakeGreen)"
            stroke="#D3EA83"
            strokeWidth="2"
          />
          <Ellipse cx="235" cy="97" rx="4" ry="5" fill="#FFF9D7" stroke="#316B2F" strokeWidth="1" />
          <Circle cx="236" cy="97" r="2" fill="#182B1A" />
          <Circle cx="236.5" cy="96.5" r="0.7" fill="#FFFFFF" />
          <Path d="m248 103 8 2m-5-3 5-4" stroke="#E66D55" strokeWidth="1.5" strokeLinecap="round" />
          <Path d="M214 189c5 0 9 2 12 5" fill="none" stroke="#FFF1B7" strokeOpacity="0.72" strokeWidth="2" strokeLinecap="round" />

          <Path d="M41 93 47 90l3 6-6 3zM318 119l2-5 5 2-2 5zM77 199l2-4 4 2-2 4z" fill="#FFE18A" />
          <Circle cx="46" cy="91" r="1.5" fill="#FFF9CF" />
          <Circle cx="323" cy="116" r="1.5" fill="#FFF9CF" />
        </Svg>
      </Animated.View>

      <Animated.View pointerEvents="none" style={[styles.dice, diceStyle]}>
        <Dice />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  illustration: {
    alignSelf: 'center',
    height: 250,
    maxWidth: 420,
    overflow: 'hidden',
    position: 'relative',
    width: '100%',
  },
  dice: {
    height: 76,
    left: '50%',
    marginLeft: -38,
    position: 'absolute',
    top: 0,
    width: 76,
  },
});

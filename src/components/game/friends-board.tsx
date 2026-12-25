import { useEffect, useRef } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import {
  getBoardCellPosition,
  getBoardNumberAt,
  LADDERS,
  SNAKES,
  TOKEN_SPECIAL_MOVE_DURATION_MS,
  TOKEN_STEP_DURATION_MS,
  type Player,
} from '@/lib/game/friends-game';

type FriendsBoardProps = {
  players: Player[];
  activePlayerId?: number;
  onLayout: (event: LayoutChangeEvent) => void;
  size: { width: number; height: number };
};

type Point = { x: number; y: number };

function cellCenter(position: number, size: FriendsBoardProps['size']): Point | null {
  const cellWidth = size.width / 10;
  const cellHeight = size.height / 10;
  const location = getBoardCellPosition(position);
  if (!location) return null;
  return { x: location.column * cellWidth + cellWidth / 2, y: location.row * cellHeight + cellHeight / 2 };
}

function MovingToken({ player, index, size, isActive }: { player: Player; index: number; size: FriendsBoardProps['size']; isActive: boolean }) {
  const left = useSharedValue(-40);
  const top = useSharedValue(-40);
  const previousPosition = useRef(player.position);

  useEffect(() => {
    const cellWidth = size.width / 10;
    const cellHeight = size.height / 10;
    const location = getBoardCellPosition(player.position);
    if (!location || !size.width || !size.height) {
      left.value = withTiming(-40, { duration: 80 });
      top.value = withTiming(-40, { duration: 80 });
      return;
    }
    const offsets = [[-5, -4], [5, -4], [-5, 4], [5, 4]] as const;
    const [offsetX, offsetY] = offsets[index];
    const duration = Math.abs(player.position - previousPosition.current) > 1
      ? TOKEN_SPECIAL_MOVE_DURATION_MS
      : TOKEN_STEP_DURATION_MS;
    previousPosition.current = player.position;
    left.value = withTiming(location.column * cellWidth + cellWidth / 2 - 9 + offsetX, { duration });
    top.value = withTiming(location.row * cellHeight + cellHeight / 2 - 11 + offsetY, { duration });
  }, [index, left, player.position, size, top]);

  const style = useAnimatedStyle(() => ({ left: left.value, top: top.value }));
  return (
    <Animated.View style={[{ position: 'absolute', zIndex: 10, width: 18, height: 22, alignItems: 'center', justifyContent: 'flex-end', shadowColor: isActive ? player.color : '#000', shadowOpacity: isActive ? 0.95 : 0.72, shadowRadius: isActive ? 7 : 4, shadowOffset: { width: 0, height: 2 }, elevation: isActive ? 10 : 7 }, style]}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          zIndex: 2,
          width: 10,
          height: 10,
          borderRadius: 6,
          borderWidth: 1.2,
          borderColor: isActive ? '#FFF0A1' : '#FFF8E8',
          backgroundColor: player.color,
          shadowColor: player.color,
          shadowOpacity: 0.72,
          shadowRadius: 2,
          elevation: 3,
        }}
      />
      <View
        style={{
          width: 16,
          height: 14,
          alignItems: 'center',
          justifyContent: 'center',
          borderTopLeftRadius: 9,
          borderTopRightRadius: 9,
          borderBottomLeftRadius: 5,
          borderBottomRightRadius: 5,
          borderWidth: 1.2,
          borderColor: isActive ? '#FFF0A1' : '#FFF8E8',
          backgroundColor: player.color,
        }}
      >
        <Text style={{ color: '#173A2D', fontSize: 7, lineHeight: 8, fontWeight: '900' }}>{player.id + 1}</Text>
      </View>
    </Animated.View>
  );
}

function SnakeTrail({ head, tail, size, index }: { head: number; tail: number; size: FriendsBoardProps['size']; index: number }) {
  const start = cellCenter(head, size);
  const end = cellCenter(tail, size);
  if (!start || !end) return null;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const normalX = -dy / distance;
  const normalY = dx / distance;
  const cell = Math.min(size.width, size.height) / 10;
  const count = Math.max(10, Math.round(distance / (cell * 0.42)));
  const amplitude = Math.min(cell * 0.46, distance * 0.16) * (index % 2 === 0 ? 1 : -1);
  const color = ['#124B40', '#2D6855', '#1A5A4A'][index % 3];
  const highlight = ['#D7B493', '#F4C76B', '#AFC7BB'][index % 3];
  const points = Array.from({ length: count + 1 }, (_, step) => {
    const progress = step / count;
    const curve = Math.sin(progress * Math.PI * 2) * amplitude;
    return { x: start.x + dx * progress + normalX * curve, y: start.y + dy * progress + normalY * curve };
  });

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      {points.slice(0, -1).map((point, segmentIndex) => {
        const next = points[segmentIndex + 1];
        const segmentX = next.x - point.x;
        const segmentY = next.y - point.y;
        const length = Math.sqrt(segmentX * segmentX + segmentY * segmentY) + 2;
        const angle = Math.atan2(segmentY, segmentX) * (180 / Math.PI);
        return (
          <View key={`snake-${head}-${segmentIndex}`} style={{ position: 'absolute', left: (point.x + next.x) / 2 - length / 2, top: (point.y + next.y) / 2 - cell * 0.16, width: length, height: cell * 0.32, borderRadius: cell * 0.2, borderWidth: 1, borderColor: '#0B5039', backgroundColor: segmentIndex % 2 === 0 ? color : '#20815B', shadowColor: '#03271D', shadowOpacity: 0.68, shadowRadius: 2, shadowOffset: { width: 0, height: 2 }, elevation: 3, transform: [{ rotate: `${angle}deg` }] }}>
            <View style={{ position: 'absolute', top: 1, left: '18%', width: '62%', height: 2, borderRadius: 2, backgroundColor: highlight, opacity: 0.8 }} />
          </View>
        );
      })}
      <View style={{ position: 'absolute', left: start.x - cell * 0.24, top: start.y - cell * 0.19, width: cell * 0.48, height: cell * 0.38, borderRadius: cell * 0.23, borderWidth: 1.5, borderColor: '#D7B493', backgroundColor: '#124B40', alignItems: 'center', justifyContent: 'center', shadowColor: '#062F2A', shadowOpacity: 0.75, shadowRadius: 3, elevation: 5 }}>
        <View style={{ position: 'absolute', top: cell * 0.08, left: cell * 0.1, width: cell * 0.09, height: cell * 0.12, borderRadius: cell * 0.07, backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#062F2A' }} />
        <View style={{ position: 'absolute', top: cell * 0.08, right: cell * 0.1, width: cell * 0.09, height: cell * 0.12, borderRadius: cell * 0.07, backgroundColor: '#FFF8E8', borderWidth: 1, borderColor: '#062F2A' }} />
        <View style={{ position: 'absolute', right: -cell * 0.12, bottom: cell * 0.03, width: cell * 0.19, height: 2, borderRadius: 2, backgroundColor: '#F4C76B', transform: [{ rotate: '-12deg' }] }} />
      </View>
      <View style={{ position: 'absolute', left: end.x - cell * 0.12, top: end.y - cell * 0.12, width: cell * 0.24, height: cell * 0.24, borderRadius: cell * 0.13, backgroundColor: '#216E4A', borderWidth: 1, borderColor: '#9DC76D' }} />
    </View>
  );
}

function LadderTrail({ base, top, size, index }: { base: number; top: number; size: FriendsBoardProps['size']; index: number }) {
  const start = cellCenter(base, size);
  const end = cellCenter(top, size);
  if (!start || !end) return null;

  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const distance = Math.sqrt(dx * dx + dy * dy);
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);
  const cell = Math.min(size.width, size.height) / 10;
  const normalX = -dy / distance;
  const normalY = dx / distance;
  const railGap = cell * 0.24;
  const railWidth = Math.max(3, cell * 0.11);
  const ladderWidth = railGap * 2 + railWidth;
  const rungCount = Math.max(5, Math.floor(distance / (cell * 0.72)));
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }}>
      {[-1, 1].map((side) => {
        const railX = (start.x + end.x) / 2 + normalX * railGap * side;
        const railY = (start.y + end.y) / 2 + normalY * railGap * side;
        return <View key={`rail-${base}-${side}`} style={{ position: 'absolute', left: railX - railWidth / 2, top: railY - distance / 2, width: railWidth, height: distance, borderRadius: railWidth, borderWidth: 1, borderColor: '#FFF2C7', backgroundColor: index % 2 === 0 ? '#A96832' : '#C98A43', shadowColor: '#4A2E1E', shadowOpacity: 0.72, shadowRadius: 3, shadowOffset: { width: 1, height: 2 }, elevation: 4, transform: [{ rotate: `${angle + 90}deg` }] }} />;
      })}
      {Array.from({ length: rungCount }, (_, rung) => {
        const progress = (rung + 1) / (rungCount + 1);
        const rungX = start.x + dx * progress;
        const rungY = start.y + dy * progress;
        return <View key={`rung-${base}-${rung}`} style={{ position: 'absolute', left: rungX - ladderWidth / 2, top: rungY - cell * 0.045, width: ladderWidth, height: cell * 0.09, borderRadius: 3, borderWidth: 1, borderColor: '#FFF4C9', backgroundColor: '#E6BD69', shadowColor: '#57370F', shadowOpacity: 0.65, shadowRadius: 2, shadowOffset: { width: 0, height: 1 }, elevation: 3, transform: [{ rotate: `${angle}deg` }] }} />;
      })}
    </View>
  );
}

export function FriendsBoard({ players, activePlayerId, onLayout, size }: FriendsBoardProps) {
  return (
    <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center' }}>
      <View style={{ width: '100%', aspectRatio: 0.88, marginBottom: 3 }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: 5, right: -2, top: 7, bottom: -2, borderRadius: 13, backgroundColor: '#062F2A', borderWidth: 1, borderColor: '#A96832', shadowColor: '#000', shadowOpacity: 0.62, shadowRadius: 8, shadowOffset: { width: 0, height: 6 }, elevation: 10 }} />
      <View style={{ flex: 1, padding: 3, borderRadius: 13, borderWidth: 2, borderColor: '#F4C76B', backgroundColor: '#124B40', shadowColor: '#000', shadowOpacity: 0.56, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}>
        <View style={{ flex: 1, padding: 2, borderRadius: 9, borderWidth: 1, borderColor: '#D7B493', backgroundColor: '#A96832' }}>
          <LinearGradient colors={['#FFF8E8', '#F5E8D5', '#E8D0A8']} style={{ flex: 1, padding: 2, borderRadius: 7, borderWidth: 1, borderColor: '#FFF2C7' }}>
            <View onLayout={onLayout} className="relative flex-1 flex-row flex-wrap overflow-hidden rounded-[5px] border border-[#C4A66D]">
              {Array.from({ length: 100 }, (_, index) => {
                const row = Math.floor(index / 10);
                const column = index % 10;
                const number = getBoardNumberAt(row, column);
                const warm = (row + column) % 2 === 0;
                const isHome = number === 1;
                const isFinish = number === 100;
                return (
                  <View key={number} className="items-center justify-center" style={{ width: '10%', height: '10%', borderWidth: 0.55, borderTopColor: warm ? '#FFFDF6' : '#E1C493', borderLeftColor: warm ? '#FFF9EA' : '#D7B493', borderRightColor: warm ? '#D8C39A' : '#A96832', borderBottomColor: warm ? '#C9B483' : '#8C5535', backgroundColor: warm ? '#FFF8E8' : '#E5C996' }}>
                    <Text style={{ position: 'absolute', left: 2, top: 1, fontSize: 8, lineHeight: 9, fontWeight: '900', color: '#241B14', opacity: 0.82 }}>{number}</Text>
                    {isHome ? <View style={{ position: 'absolute', right: 2, bottom: 2, width: 5, height: 5, borderRadius: 3, backgroundColor: '#B75C37', borderWidth: 1, borderColor: '#FFE1A0' }} /> : null}
                    {isFinish ? <View style={{ position: 'absolute', right: 1, bottom: 1, width: 7, height: 7, borderRadius: 4, backgroundColor: '#F4C76B', borderWidth: 1, borderColor: '#FFF8E8', shadowColor: '#FFE17D', shadowOpacity: 1, shadowRadius: 4, elevation: 3 }} /> : null}
                  </View>
                );
              })}
              {Object.entries(SNAKES).map(([head, tail], index) => <SnakeTrail key={`snake-${head}`} head={Number(head)} tail={tail} size={size} index={index} />)}
              {Object.entries(LADDERS).map(([base, top], index) => <LadderTrail key={`ladder-${base}`} base={Number(base)} top={top} size={size} index={index} />)}
              {players.map((player, index) => (
                <MovingToken
                  key={player.id}
                  player={player}
                  index={index}
                  size={size}
                  isActive={player.id === activePlayerId}
                />
              ))}
            </View>
          </LinearGradient>
        </View>
      </View>
      </View>
    </View>
  );
}

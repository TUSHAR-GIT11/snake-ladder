import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ServerCoinGameScreen } from '@/components/game/server-coin-game-screen';
import { newCoinGameRequestId } from '@/services/coin-games';

export default function OnlineRoomRoute() {
  const router = useRouter();
  const { roomId } = useLocalSearchParams<{ roomId?: string }>();

  if (!roomId) return <Redirect href="/game/online-multiplayer" />;
  return (
    <ServerCoinGameScreen
      roomId={roomId}
      onExit={() => router.replace({
        pathname: '/game/online-multiplayer',
        params: { fresh: newCoinGameRequestId() },
      })}
    />
  );
}

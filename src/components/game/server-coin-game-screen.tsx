import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, StatusBar, Text, View, type LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, Coins } from 'lucide-react-native';
import { AnimatedDice, DICE_SPIN_DURATION_MS, DICE_TO_TOKEN_DELAY_MS } from '@/components/game/animated-dice';
import { FriendsBoard } from '@/components/game/friends-board';
import { GamePlayerCards, GameStatusPanel } from '@/components/game/game-mode-screen';
import { HomeBackground } from '@/components/home/home-background';
import { ExitGameConfirmationModal } from '@/components/modals/exit-game-confirmation-modal';
import { WinnerPanel } from '@/components/game/winner-panel';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { triggerHaptic } from '@/lib/haptics';
import {
  PLAYER_COLORS,
  TOKEN_SPECIAL_MOVE_DURATION_MS,
  TOKEN_STEP_DURATION_MS,
  type Player,
} from '@/lib/game/friends-game';
import {
  fetchCoinGameState,
  abandonCoinGame,
  cancelOnlineCoinRoom,
  isOnlineRoomHost,
  leaveActiveOnlineMatch,
  leaveOnlineCoinRoom,
  newCoinGameRequestId,
  rollCoinGame,
  type CoinGameState,
} from '@/services/coin-games';
import { playDiceRollSound, playStepSound, stopStepSound, waitForStepSounds } from '@/lib/dice-sound';

const AI_TURN_DELAY_MS = 850;

function wait(duration: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, duration));
}

export function ServerCoinGameScreen({
  roomId,
  onPlayAgain,
  onExit,
  hideLoadingMessage = false,
}: {
  roomId: string;
  onPlayAgain?: () => void;
  onExit: () => void;
  hideLoadingMessage?: boolean;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id;
  const { balance, refreshBalance } = useCoinWallet();
  const [game, setGame] = useState<CoinGameState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRolling, setIsRolling] = useState(false);
  const [isAnimating, setIsAnimating] = useState(false);
  const [animationSeat, setAnimationSeat] = useState<number | null>(null);
  const [animationDice, setAnimationDice] = useState<number | null>(null);
  const [diceRollKey, setDiceRollKey] = useState(0);
  const [displayPositions, setDisplayPositions] = useState<Record<number, number> | null>(null);
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [exitConfirmationVisible, setExitConfirmationVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitError, setExitError] = useState<string | null>(null);
  const retryActionId = useRef<string | null>(null);
  const refreshedCompletedGame = useRef(false);
  const refreshInFlight = useRef(false);
  const actionInFlight = useRef(false);
  const terminalState = useRef(false);
  const exitRequested = useRef(false);
  const exitInFlight = useRef(false);
  const initializedTurnNumber = useRef<number | null>(null);
  const playedTurnNumbers = useRef<Set<number>>(new Set());
  const shouldInterceptBack = !game || game.status === 'active' || game.status === 'waiting';

  const requestExitConfirmation = useCallback(() => {
    setExitError(null);
    setExitConfirmationVisible(true);
  }, []);

  const continuePlaying = useCallback(() => {
    if (exitInFlight.current) return;
    setExitConfirmationVisible(false);
    setExitError(null);
  }, []);

  const refreshGame = useCallback(async () => {
    if (refreshInFlight.current || actionInFlight.current || exitRequested.current || terminalState.current) return;
    refreshInFlight.current = true;
    try {
      const nextState = await fetchCoinGameState(roomId);
      if (!actionInFlight.current && !exitRequested.current) {
        setGame(nextState);
        setLoadError(null);
        if (nextState.status === 'completed' || nextState.status === 'cancelled') {
          terminalState.current = true;
        }
        if (nextState.status === 'completed' && !refreshedCompletedGame.current) {
          refreshedCompletedGame.current = true;
          void refreshBalance().catch((error: unknown) => {
            console.error('[coin-wallet] Could not refresh balance after server game', error);
          });
        }
      }
    } catch (error) {
      if (!actionInFlight.current && !exitRequested.current) {
        setLoadError(error instanceof Error ? error.message : 'Could not load this game.');
      }
    } finally {
      setIsLoading(false);
      refreshInFlight.current = false;
    }
  }, [refreshBalance, roomId]);

  useEffect(() => {
    const initialRequest = setTimeout(() => void refreshGame(), 0);
    const interval = setInterval(() => void refreshGame(), 2000);
    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshGame();
    });
    return () => {
      clearTimeout(initialRequest);
      clearInterval(interval);
      appStateSubscription.remove();
      stopStepSound();
    };
  }, [refreshGame]);

  useEffect(() => {
    if (!game) return;

    if (initializedTurnNumber.current === null) {
      initializedTurnNumber.current = game.turn_number;
      for (const turn of game.recent_turns) {
        playedTurnNumbers.current.add(turn.turn_number);
      }
      return;
    }

    const newTurns = game.recent_turns
      .filter((turn) => turn.turn_number > initializedTurnNumber.current!)
      .sort((left, right) => left.turn_number - right.turn_number);

    for (const turn of newTurns) {
      if (playedTurnNumbers.current.has(turn.turn_number)) continue;
      playedTurnNumbers.current.add(turn.turn_number);
      void playDiceRollSound();
    }
    if (game.turn_number > initializedTurnNumber.current) {
      initializedTurnNumber.current = game.turn_number;
    }
  }, [game]);

  useEffect(() => {
    if (!shouldInterceptBack) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestExitConfirmation();
      return true;
    });
    return () => subscription.remove();
  }, [requestExitConfirmation, shouldInterceptBack]);

  const players = useMemo<Player[]>(() => (game?.players ?? []).map((player) => ({
    id: player.seat - 1,
    name: player.left_at ? `${player.player_name} (Left)` : player.player_name,
    position: player.position,
    color: player.player_color || PLAYER_COLORS[player.seat - 1],
  })), [game?.players]);

  const placements = useMemo<Player[]>(() => {
    if (!game || game.status !== 'completed') return [];
    return [...game.players]
      .sort((left, right) => (left.placement_rank ?? 99) - (right.placement_rank ?? 99))
      .map((player) => ({
        id: player.seat - 1,
        name: player.left_at ? `${player.player_name} (Left)` : player.player_name,
        position: player.position,
        color: player.player_color || PLAYER_COLORS[player.seat - 1],
      }));
  }, [game]);

  const handleBoardLayout = useCallback((event: LayoutChangeEvent) => {
    setBoardSize({
      width: event.nativeEvent.layout.width,
      height: event.nativeEvent.layout.height,
    });
  }, []);

  const roll = useCallback(async () => {
    if (!game || !user?.id || isRolling || actionInFlight.current || exitRequested.current) return;
    if (!retryActionId.current) retryActionId.current = newCoinGameRequestId();
    actionInFlight.current = true;
    setIsRolling(true);
    setActionError(null);
    try {
      const nextState = await rollCoinGame(roomId, retryActionId.current);
      if (exitRequested.current) return;
      retryActionId.current = null;
      const newTurns = nextState.recent_turns
        .filter((turn) => turn.turn_number > game.turn_number)
        .sort((left, right) => left.turn_number - right.turn_number);

      if (newTurns.length > 0) {
        setDisplayPositions(Object.fromEntries(game.players.map((player) => [player.seat, player.position])));
        setIsAnimating(true);

        for (const [index, turn] of newTurns.entries()) {
          if (exitRequested.current) return;
          const turnPlayer = nextState.players.find((player) => player.seat === turn.player_seat);
          if (index > 0 && nextState.game_mode === 'ai' && turnPlayer?.is_ai) {
            await wait(AI_TURN_DELAY_MS);
          }

          setAnimationSeat(turn.player_seat);
          setAnimationDice(turn.dice_roll);
          setDiceRollKey((key) => key + 1);
          if (!playedTurnNumbers.current.has(turn.turn_number)) {
            playedTurnNumbers.current.add(turn.turn_number);
            void playDiceRollSound();
          }
          setDisplayPositions((positions) => ({
            ...positions,
            [turn.player_seat]: turn.from_position,
          }));
          await wait(DICE_SPIN_DURATION_MS);
          await wait(DICE_TO_TOKEN_DELAY_MS);
          if (exitRequested.current) return;

          const rolledPosition = turn.from_position + turn.dice_roll <= 100
            ? turn.from_position + turn.dice_roll
            : turn.from_position;
          for (let position = turn.from_position + 1; position <= rolledPosition; position += 1) {
            void playStepSound();
            setDisplayPositions((positions) => ({
              ...positions,
              [turn.player_seat]: position,
            }));
            await wait(TOKEN_STEP_DURATION_MS);
            if (exitRequested.current) return;
          }

          if (turn.to_position !== rolledPosition) {
            setDisplayPositions((positions) => ({
              ...positions,
              [turn.player_seat]: turn.to_position,
            }));
            await wait(TOKEN_SPECIAL_MOVE_DURATION_MS);
            if (exitRequested.current) return;
          }
        }
      }

      setGame(nextState);
      setDisplayPositions(null);
      setAnimationSeat(null);
      setAnimationDice(null);
      setIsAnimating(false);
      if (nextState.status === 'completed' || nextState.status === 'cancelled') {
        terminalState.current = true;
      }
      if (nextState.status === 'completed' && !refreshedCompletedGame.current) {
        refreshedCompletedGame.current = true;
        void refreshBalance().catch((error: unknown) => {
          console.error('[coin-wallet] Could not refresh balance after server game', error);
        });
      }
    } catch (error) {
      if (!exitRequested.current) {
        void triggerHaptic('error');
        setActionError(error instanceof Error ? error.message : 'Could not submit your move.');
        setDisplayPositions(null);
        setAnimationSeat(null);
        setAnimationDice(null);
        setIsAnimating(false);
      }
    } finally {
      await waitForStepSounds();
      actionInFlight.current = false;
      if (!exitRequested.current) setIsRolling(false);
    }
  }, [game, isRolling, refreshBalance, roomId, user?.id]);

  const exitGame = useCallback(async () => {
    if (exitInFlight.current) return;
    stopStepSound();
    exitInFlight.current = true;
    exitRequested.current = true;
    setIsExiting(true);
    setExitError(null);
    try {
      const currentGame = game ?? await fetchCoinGameState(roomId);
      if (currentGame.status === 'waiting') {
        if (userId && isOnlineRoomHost(currentGame, userId)) {
          await cancelOnlineCoinRoom(roomId);
        } else {
          await leaveOnlineCoinRoom(roomId);
        }
      } else if (currentGame.status === 'active' && currentGame.game_mode === 'ai') {
        await abandonCoinGame(roomId);
      } else if (currentGame.status === 'active' && currentGame.game_mode === 'online') {
        await leaveActiveOnlineMatch(roomId);
      }

      setExitConfirmationVisible(false);
      onExit();
    } catch (error) {
      exitRequested.current = false;
      void triggerHaptic('error');
      setExitError(error instanceof Error ? error.message : 'Could not exit the game. Please try again.');
      setIsRolling(false);
      setDisplayPositions(null);
      setAnimationSeat(null);
      setAnimationDice(null);
      setIsAnimating(false);
      void refreshGame();
    } finally {
      exitInFlight.current = false;
      if (!exitRequested.current) setIsExiting(false);
    }
  }, [game, onExit, refreshGame, roomId, userId]);

  if (game?.status === 'completed' && placements.length > 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <WinnerPanel
          winner={placements[0]}
          placements={placements}
          saveStatus="saved"
          saveError={null}
          onRetrySave={() => undefined}
          onPlayAgain={onPlayAgain ?? (() => router.replace(
            game.game_mode === 'ai'
              ? { pathname: '/game/play-vs-ai', params: { requestId: newCoinGameRequestId() } }
              : { pathname: '/game/online-multiplayer', params: { fresh: newCoinGameRequestId() } },
          ))}
          onHome={() => router.replace('/home')}
          coinReward={game.coin_reward}
          coinBalance={balance}
          showUnverifiedRewardsNotice={false}
          aiMode={game.game_mode === 'ai'}
          aiHumanWon={
            game.game_mode === 'ai'
              && placements[0]?.id === (game.players.find((player) => player.user_id === userId)?.seat ?? 0) - 1
          }
        />
      </SafeAreaView>
    );
  }

  if (game?.status === 'cancelled') {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDF6ED', padding: 28 }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <Text style={{ color: '#241B14', fontSize: 20, fontWeight: '900', textAlign: 'center' }}>
          {game.started_at ? 'This game ended when a player left.' : 'This room was cancelled.'}
        </Text>
        <Text style={{ marginTop: 8, color: '#8D8579', textAlign: 'center' }}>
          {game.started_at
            ? 'Incomplete games are not saved as completed and do not award coins.'
            : 'The 30-coin room creation fee is non-refundable.'}
        </Text>
        <Pressable
          onPress={onExit}
          style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 13, borderRadius: 14, backgroundColor: '#F4C76B' }}
        >
          <Text style={{ color: '#173A2D', fontWeight: '900' }}>
            {game.game_mode === 'online' ? 'Back to Online Play' : 'Back'}
          </Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (!game && isLoading) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <ActivityIndicator size="large" color="#A96832" />
        {!hideLoadingMessage ? <Text style={{ marginTop: 14, color: '#241B14', fontWeight: '800' }}>Syncing server game…</Text> : null}
        <ExitGameConfirmationModal
          visible={exitConfirmationVisible}
          isExiting={isExiting}
          error={exitError}
          onContinue={continuePlaying}
          onExit={() => void exitGame()}
        />
      </SafeAreaView>
    );
  }

  if (!game) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDF6ED', padding: 28 }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <Text style={{ color: '#241B14', fontSize: 17, fontWeight: '900', textAlign: 'center' }}>
          {loadError ?? 'This game is unavailable.'}
        </Text>
        <Pressable onPress={requestExitConfirmation} style={{ marginTop: 20, paddingHorizontal: 24, paddingVertical: 13, borderRadius: 14, backgroundColor: '#F4C76B' }}>
          <Text style={{ color: '#173A2D', fontWeight: '900' }}>Back to Home</Text>
        </Pressable>
        <ExitGameConfirmationModal
          visible={exitConfirmationVisible}
          isExiting={isExiting}
          error={exitError}
          onContinue={continuePlaying}
          onExit={() => void exitGame()}
        />
      </SafeAreaView>
    );
  }

  const serverCurrentPlayer = game.players.find((player) => player.seat === game.current_seat);
  const activeSeat = animationSeat ?? game.current_seat;
  const activeServerPlayer = game.players.find((player) => player.seat === activeSeat);
  const currentPlayer = activeSeat === null
    ? undefined
    : players.find((player) => player.id === activeSeat - 1);
  const isMyTurn = Boolean(
    serverCurrentPlayer
      && !serverCurrentPlayer.left_at
      && user?.id
      && serverCurrentPlayer.user_id === user.id
      && !serverCurrentPlayer.is_ai,
  );
  const isAiTurn = Boolean(
    game.game_mode === 'ai'
      && activeServerPlayer?.is_ai,
  );
  const isWaiting = game.status === 'waiting';
  const latestTurn = game.recent_turns?.[game.recent_turns.length - 1];
  const displayedDice = animationDice ?? latestTurn?.dice_roll ?? 1;
  const displayPlayers = players.map((player) => ({
    ...player,
    position: displayPositions?.[player.id + 1] ?? player.position,
  }));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: isWaiting ? 14 : 12, paddingBottom: isWaiting ? 14 : 5 }}>
        {isWaiting ? (
          <View style={{ height: 58, flexDirection: 'row', alignItems: 'center' }}>
            <Pressable onPress={requestExitConfirmation} accessibilityRole="button" accessibilityLabel="Go back" style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 21, borderWidth: 1, borderColor: '#D7B493', backgroundColor: '#A96832' }}>
              <ArrowLeft size={20} color="#FFFFFF" />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center', marginRight: 42 }}>
              <Text style={{ color: '#241B14', fontSize: 17, fontWeight: '900' }}>
                {`Room ${game.room_code ?? ''}`}
              </Text>
            </View>
            <View style={{ position: 'absolute', right: 0, height: 30, flexDirection: 'row', alignItems: 'center', borderRadius: 15, backgroundColor: 'rgba(244,199,107,0.12)', paddingHorizontal: 9 }}>
              <Coins size={14} color="#F4C76B" />
              <Text style={{ marginLeft: 5, color: '#F4C76B', fontSize: 11, fontWeight: '900' }}>
                {balance ?? '—'}
              </Text>
            </View>
          </View>
        ) : (
          <GameStatusPanel
            currentPlayer={currentPlayer}
            onBack={requestExitConfirmation}
            isAiMode={game.game_mode === 'ai'}
            isAiTurn={isAiTurn}
            coinBalance={balance}
            title={game.game_mode === 'ai' ? 'Play vs AI' : `Room ${game.room_code ?? ''}`}
          />
        )}

        {isWaiting ? (
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18 }}>
            <Text style={{ color: '#A96832', fontSize: 11, fontWeight: '900', letterSpacing: 2, textAlign: 'center' }}>ROOM LOBBY</Text>
            <Text style={{ marginTop: 9, color: '#241B14', fontSize: 26, fontWeight: '900', textAlign: 'center' }}>
              {game.players.length} / {game.player_limit} players joined
            </Text>
            <Text style={{ marginTop: 8, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
              The host will start the game when every seat is filled.
            </Text>
            {game.players.map((player) => (
              <View key={player.seat} style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: '#E7D7C3', backgroundColor: '#FFFFFF', padding: 13 }}>
                <View style={{ width: 11, height: 11, marginRight: 10, borderRadius: 6, backgroundColor: player.player_color }} />
                <Text style={{ color: '#241B14', fontWeight: '800' }}>{player.player_name}</Text>
              </View>
            ))}
            {loadError ? <Text style={{ marginTop: 14, color: '#FFB3A7', textAlign: 'center' }}>{loadError}</Text> : null}
            <Pressable onPress={requestExitConfirmation} style={{ marginTop: 20, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 12 }}>
              <Text style={{ color: '#E6C28A', fontSize: 13, fontWeight: '800' }}>
                {game.creator_user_id === user?.id ? 'Cancel room' : 'Leave room'}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={{ flex: 1, minHeight: 0, justifyContent: 'center', paddingVertical: 8 }}>
              <FriendsBoard
                players={displayPlayers}
                activePlayerId={activeSeat ? activeSeat - 1 : undefined}
                onLayout={handleBoardLayout}
                size={boardSize}
              />
            </View>
            <View style={{ height: 92, alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ position: 'absolute', bottom: 11, width: 92, height: 15, borderRadius: 50, backgroundColor: 'rgba(2,19,16,0.72)', borderWidth: 1, borderColor: 'rgba(222,196,129,0.32)' }} />
              <View style={{ position: 'absolute', bottom: 13, width: 76, height: 12, borderRadius: 50, backgroundColor: 'rgba(83,156,102,0.7)', shadowColor: '#7FC96A', shadowOpacity: 0.85, shadowRadius: 8, elevation: 4 }} />
              <Pressable
                hapticFeedback="medium"
                onPress={() => void roll()}
                disabled={!isMyTurn || isRolling || game.status !== 'active'}
                accessibilityRole="button"
                accessibilityLabel={isRolling
                  ? isAnimating
                    ? `${currentPlayer?.name ?? 'Player'} rolled ${displayedDice}`
                    : 'Waiting for the server-generated dice roll'
                  : isMyTurn
                    ? 'Tap the dice to roll'
                    : 'Waiting for your turn'}
                accessibilityState={{ disabled: !isMyTurn || isRolling || game.status !== 'active' }}
                hitSlop={8}
                style={{
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: !isMyTurn || game.status !== 'active' ? 0.6 : 1,
                }}
              >
                <AnimatedDice value={displayedDice} rollKey={diceRollKey} />
              </Pressable>
            </View>
            <GamePlayerCards
              players={displayPlayers}
              activePlayerId={activeSeat ? activeSeat - 1 : undefined}
              placements={placements}
            />
            {loadError || actionError ? (
              <Text accessibilityLiveRegion="polite" style={{ marginBottom: 8, color: '#FFB3A7', textAlign: 'center', fontSize: 12 }}>
                {actionError ?? loadError}
              </Text>
            ) : null}
          </>
        )}
      </View>
      <ExitGameConfirmationModal
        visible={exitConfirmationVisible}
        isExiting={isExiting}
        error={exitError}
        onContinue={continuePlaying}
        onExit={() => void exitGame()}
      />
    </SafeAreaView>
  );
}


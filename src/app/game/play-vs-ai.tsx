import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, StatusBar, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '@/contexts/auth-context';
import { GameModeScreen } from '@/components/game/game-mode-screen';
import { ServerCoinGameScreen } from '@/components/game/server-coin-game-screen';
import { HomeBackground } from '@/components/home/home-background';
import { ExitGameConfirmationModal } from '@/components/modals/exit-game-confirmation-modal';
import { ResumeMatchModal } from '@/components/modals/resume-match-modal';
import { abandonCoinGame, fetchCoinGameState, getActiveAiCoinGame, newCoinGameRequestId, startAiCoinGame } from '@/services/coin-games';

const AI_ROOM_KEY_PREFIX = 'snake-ladders:active-ai-room:v1:';

function isDefinitiveStartRejection(error: unknown) {
  return typeof error === 'object'
    && error !== null
    && 'code' in error
    && typeof error.code === 'string'
    && ['P0001', '42501', '22023'].includes(error.code);
}

export default function PlayVsAiRoute() {
  const { isGuest } = useAuth();
  return isGuest ? <GameModeScreen isAiMode /> : <AuthenticatedPlayVsAiRoute />;
}

function AuthenticatedPlayVsAiRoute() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id;
  const requestId = useRef(newCoinGameRequestId());
  const startInFlight = useRef(false);
  const exitRequested = useRef(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const [exitConfirmationVisible, setExitConfirmationVisible] = useState(false);
  const [isExiting, setIsExiting] = useState(false);
  const [exitError, setExitError] = useState<string | null>(null);
  const [resumeRoomId, setResumeRoomId] = useState<string | null>(null);
  const [resumePromptVisible, setResumePromptVisible] = useState(false);

  const startGame = useCallback(async (forExit = false) => {
    if (startInFlight.current || (exitRequested.current && !forExit)) return;
    startInFlight.current = true;
    setIsStarting(true);
    setError(null);
    let startedRoomId: string | null = null;
    try {
      startedRoomId = await startAiCoinGame(requestId.current);
      await AsyncStorage.setItem(`${AI_ROOM_KEY_PREFIX}${userId}`, startedRoomId);
      if (exitRequested.current) {
        await abandonCoinGame(startedRoomId);
        router.back();
        return;
      }
      setRoomId(startedRoomId);
    } catch (startError) {
      if (exitRequested.current) {
        if (!startedRoomId && isDefinitiveStartRejection(startError)) {
          exitRequested.current = false;
          router.back();
          return;
        }
        exitRequested.current = false;
        setExitError(startError instanceof Error ? startError.message : 'Could not safely exit this game. Please try again.');
        return;
      }
      setError(startError instanceof Error ? startError.message : 'Could not start an AI game.');
    } finally {
      startInFlight.current = false;
      setIsStarting(false);
      setIsExiting(false);
    }
  }, [router, userId]);

  const requestExitConfirmation = useCallback(() => {
    setExitError(null);
    setExitConfirmationVisible(true);
  }, []);

  const continuePlaying = useCallback(() => {
    if (isExiting) return;
    setExitConfirmationVisible(false);
    setExitError(null);
  }, [isExiting]);

  const exitGame = useCallback(() => {
    if (isExiting) return;
    exitRequested.current = true;
    setIsExiting(true);
    setExitError(null);
    if (!startInFlight.current) void startGame(true);
  }, [isExiting, startGame]);

  const startFreshGame = useCallback(() => {
    requestId.current = newCoinGameRequestId();
    setRoomId(null);
    exitRequested.current = false;
    void startGame();
  }, [startGame]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void (async () => {
      const key = `${AI_ROOM_KEY_PREFIX}${userId}`;
      const savedRoomId = await AsyncStorage.getItem(key);
      if (!active) return;
      const candidateRoomId = savedRoomId ?? await getActiveAiCoinGame();
      if (!active) return;
      if (candidateRoomId) {
        try {
          const savedGame = await fetchCoinGameState(candidateRoomId);
          if (!active) return;
          const belongsToUser = savedGame.creator_user_id === userId
            && savedGame.players.some((player) => player.user_id === userId && !player.left_at);
          if (savedGame.game_mode === 'ai' && savedGame.status === 'active' && belongsToUser) {
            await AsyncStorage.setItem(key, candidateRoomId);
            setResumeRoomId(candidateRoomId);
            setResumePromptVisible(true);
            setIsStarting(false);
            return;
          }
        } catch (lookupError) {
          console.error('[ai-game] Could not validate cached match', lookupError);
        }
        await AsyncStorage.removeItem(key);
      }
      if (active) void startGame();
    })().catch((lookupError: unknown) => {
      console.error('[ai-game] Could not restore cached match', lookupError);
      if (active) void startGame();
    });
    return () => { active = false; };
  }, [startGame, userId]);

  const resumePreviousGame = useCallback(() => {
    if (!resumeRoomId) return;
    setResumePromptVisible(false);
    setRoomId(resumeRoomId);
  }, [resumeRoomId]);

  const startNewAfterResumePrompt = useCallback(async () => {
    if (!resumeRoomId || !userId) return;
    setResumePromptVisible(false);
    setIsStarting(true);
    setError(null);
    try {
      await abandonCoinGame(resumeRoomId);
      await AsyncStorage.removeItem(`${AI_ROOM_KEY_PREFIX}${userId}`);
      requestId.current = newCoinGameRequestId();
      setResumeRoomId(null);
      void startGame();
    } catch (newGameError) {
      setError(newGameError instanceof Error ? newGameError.message : 'Could not replace the previous game.');
      setIsStarting(false);
    }
  }, [resumeRoomId, startGame, userId]);

  useEffect(() => {
    if (roomId) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestExitConfirmation();
      return true;
    });
    return () => subscription.remove();
  }, [requestExitConfirmation, roomId]);

  if (roomId) {
    return (
      <ServerCoinGameScreen
        roomId={roomId}
        hideLoadingMessage
        onPlayAgain={startFreshGame}
        onExit={() => router.back()}
      />
    );
  }

  if (resumePromptVisible) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <ResumeMatchModal visible onResume={resumePreviousGame} onNewGame={() => void startNewAfterResumePrompt()} />
    </SafeAreaView>;
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 }}>
        {isStarting ? <ActivityIndicator size="large" color="#A96832" /> : null}
        {error ? <Text accessibilityLiveRegion="polite" style={{ marginTop: 16, color: '#A96832', fontSize: 16, fontWeight: '900', textAlign: 'center' }}>
          {error}
        </Text> : null}
        {error ? (
          <Pressable hapticFeedback="medium" onPress={() => void startGame()} disabled={isStarting} style={{ marginTop: 20, paddingHorizontal: 22, paddingVertical: 13, borderRadius: 14, backgroundColor: '#A96832' }}>
            <Text style={{ color: '#FFFFFF', fontWeight: '900' }}>Try Again</Text>
          </Pressable>
        ) : null}
        {!isStarting ? (
          <Pressable onPress={requestExitConfirmation} style={{ marginTop: 14, paddingHorizontal: 22, paddingVertical: 12 }}>
            <Text style={{ color: '#8D8579', fontWeight: '800' }}>Back to Home</Text>
          </Pressable>
        ) : null}
      </View>
      <ExitGameConfirmationModal
        visible={exitConfirmationVisible}
        isExiting={isExiting}
        error={exitError}
        onContinue={continuePlaying}
        onExit={exitGame}
      />
    </SafeAreaView>
  );
}

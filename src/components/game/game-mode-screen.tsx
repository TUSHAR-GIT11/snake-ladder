import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, BackHandler, ScrollView, StatusBar, Text, TextInput, View, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bot, Coins, Dices, UserRound, UsersRound } from 'lucide-react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { FriendsBoard } from '@/components/game/friends-board';
import { WinnerPanel } from '@/components/game/winner-panel';
import { HomeBackground } from '@/components/home/home-background';
import { BackButton } from '@/components/ui/back-button';
import { AnimatedDice, DICE_DOTS, DICE_SPIN_DURATION_MS, DICE_TO_TOKEN_DELAY_MS } from '@/components/game/animated-dice';
import { ExitGameConfirmationModal } from '@/components/modals/exit-game-confirmation-modal';
import { ResumeMatchModal } from '@/components/modals/resume-match-modal';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { AI_MINIMUM_BALANCE } from '@/services/coin-economy';
import {
  getNextActiveTurn,
  PLAYER_COLORS,
  resolveLanding,
  TOKEN_SPECIAL_MOVE_DURATION_MS,
  TOKEN_STEP_DURATION_MS,
  type Player,
} from '@/lib/game/friends-game';
import { saveGameResult } from '@/services/game-results';
import { playDiceRollSound, playStepSound, stopStepSound, waitForStepSounds } from '@/lib/dice-sound';
import { discardAiMatchDraft, loadAiMatchDraft, saveAiMatchDraft, type AiMatchDraft } from '@/services/ai-match-draft';

const AVATAR_COLORS = ['#55B6FA', '#F34243', '#3FCB6E', '#FFC229'];
const AI_TURN_DELAY_MS = 850;
let matchKeySequence = 0;

function createClientMatchId() {
  matchKeySequence += 1;
  return `${Date.now().toString(36)}-${matchKeySequence.toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

function getSaveErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (
    typeof error === 'object'
    && error !== null
    && 'message' in error
    && typeof error.message === 'string'
  ) {
    return error.message;
  }
  return 'Could not save match results. Please try again.';
}

function wait(duration: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, duration));
}

function GameBackdrop() {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}>
      <LinearGradient
        colors={['#FAF4EA', '#FDF6ED', '#F5E8D5']}
        locations={[0, 0.52, 1]}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
      />
      <View style={{ position: 'absolute', top: '9%', right: -140, width: 340, height: 340, borderRadius: 170, backgroundColor: 'rgba(169,104,50,0.05)' }} />
      <View style={{ position: 'absolute', bottom: '5%', left: -150, width: 330, height: 330, borderRadius: 165, backgroundColor: 'rgba(231,215,195,0.22)' }} />
      <LinearGradient
        colors={['rgba(169,104,50,0.04)', 'rgba(169,104,50,0)']}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '34%' }}
      />
    </View>
  );
}

function PremiumDice({ value, rotate, offsetY = 0 }: { value: number; rotate: number; offsetY?: number }) {
  return (
    <View
      style={{
        width: 58,
        height: 58,
        marginHorizontal: -2,
        transform: [{ rotate: `${rotate}deg` }, { translateY: offsetY }],
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: 5,
          right: -2,
          bottom: -7,
          height: 54,
          borderRadius: 13,
          backgroundColor: '#B9A76F',
          borderWidth: 1,
          borderColor: '#8E7B4D',
        }}
      />
      <LinearGradient
        colors={['#FFFDF3', '#F8F1D7', '#E8DDB7']}
        start={{ x: 0.1, y: 0 }}
        end={{ x: 0.9, y: 1 }}
        style={{
          width: 58,
          height: 58,
          borderRadius: 13,
          borderWidth: 1,
          borderColor: '#FFFBEA',
          padding: 8,
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignContent: 'space-between',
          justifyContent: 'space-between',
          shadowColor: '#000',
          shadowOpacity: 0.48,
          shadowRadius: 7,
          shadowOffset: { width: 3, height: 6 },
          elevation: 10,
        }}
      >
        {Array.from({ length: 9 }, (_, index) => (
          <View key={index} style={{ width: '29%', height: '29%', alignItems: 'center', justifyContent: 'center' }}>
            {DICE_DOTS[value].includes(index) ? (
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: '#C93D31',
                  borderWidth: 1,
                  borderColor: '#8F251F',
                  shadowColor: '#762019',
                  shadowOpacity: 0.65,
                  shadowRadius: 2,
                  shadowOffset: { width: 1, height: 1 },
                  elevation: 2,
                }}
              />
            ) : null}
          </View>
        ))}
      </LinearGradient>
    </View>
  );
}

export function GameStatusPanel({
  currentPlayer,
  onBack,
  isAiMode,
  isAiTurn,
  coinBalance,
  title,
}: {
  currentPlayer?: Player;
  onBack: () => void;
  isAiMode: boolean;
  isAiTurn: boolean;
  coinBalance: number | null;
  title?: string;
}) {
  const turnChange = useSharedValue(0);
  const diceMotion = useSharedValue(0);

  useEffect(() => {
    turnChange.value = 0;
    turnChange.value = withSequence(
      withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) }),
      withTiming(0, { duration: 420, easing: Easing.out(Easing.cubic) }),
    );
  }, [currentPlayer?.id, turnChange]);

  useEffect(() => {
    diceMotion.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(diceMotion);
  }, [diceMotion]);

  const turnCardStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 700 },
      { rotateX: `${turnChange.value * -2}deg` },
      { scale: 1 + turnChange.value * 0.015 },
    ],
    shadowOpacity: 0.2 + turnChange.value * 0.16,
    shadowRadius: 7 + turnChange.value * 5,
  }));
  const diceIconStyle = useAnimatedStyle(() => ({
    transform: [
      { rotateZ: `${diceMotion.value * 6 - 3}deg` },
      { scale: 0.96 + diceMotion.value * 0.08 },
    ],
  }));

  return (
    <View style={{ marginTop: 8, marginBottom: 8 }}>
      <View style={{ height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', left: 8 }}>
          <BackButton onPress={onBack} accessibilityLabel="Go back" />
        </View>
        <View
          accessibilityLabel={`Coin balance: ${coinBalance === null ? 'unavailable' : coinBalance}`}
          style={{
            position: 'absolute',
            right: 0,
            height: 32,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 8,
            borderRadius: 16,
            borderWidth: 1,
            borderColor: '#E7D7C3',
            backgroundColor: '#FFFFFF',
          }}
        >
          <Coins size={14} color="#A96832" />
          <Text style={{ marginLeft: 4, color: '#241B14', fontSize: 10, fontWeight: '900' }}>
            {coinBalance === null ? '--' : coinBalance.toLocaleString()}
          </Text>
        </View>
        <LinearGradient
          colors={['#FFFFFF', '#FFFDFC']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            height: 40,
            flexDirection: 'row',
            alignItems: 'center',
            paddingHorizontal: 15,
            borderRadius: 22,
            borderWidth: 1,
            borderColor: '#E7D7C3',
            shadowColor: '#000',
            shadowOpacity: 0.3,
            shadowRadius: 7,
            shadowOffset: { width: 0, height: 4 },
            elevation: 5,
          }}
        >
          {isAiMode ? <Bot size={17} color="#A96832" strokeWidth={2.5} /> : <UsersRound size={17} color="#A96832" strokeWidth={2.5} />}
          <Text style={{ marginLeft: 8, color: '#241B14', fontSize: 15, fontWeight: '900', letterSpacing: 0.1 }}>
            {title ?? (isAiMode ? 'Play vs AI' : 'Play with Friends')}
          </Text>
        </LinearGradient>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <View style={{ flex: 1, minWidth: 0, height: 60 }}>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 4,
              right: 4,
              bottom: 0,
              height: 52,
              borderRadius: 16,
              backgroundColor: '#E7D7C3',
              borderWidth: 1,
              borderColor: '#D8C3A5',
            }}
          />
          <Animated.View
            style={[
              {
                flex: 1,
                marginBottom: 5,
                borderRadius: 16,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                elevation: 6,
              },
              turnCardStyle,
            ]}
          >
            <LinearGradient
              colors={['#FFFFFF', '#FFFDFC']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                paddingHorizontal: 12,
                borderRadius: 16,
                borderWidth: 1.2,
                borderColor: '#D8C3A5',
              }}
            >
              <View
                style={{
                  width: 19,
                  height: 19,
                  marginRight: 9,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 10,
                  backgroundColor: '#FBF4EA',
                  borderWidth: 1,
                  borderColor: '#E7D7C3',
                }}
              >
                <View
                  style={{
                    width: 10,
                    height: 10,
                    borderRadius: 5,
                    backgroundColor: currentPlayer?.color ?? '#A96832',
                    borderWidth: 1,
                    borderColor: '#FFFFFF',
                    shadowColor: currentPlayer?.color ?? '#A96832',
                    shadowOpacity: 0.9,
                    shadowRadius: 4,
                    elevation: 3,
                  }}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={{ color: '#8D8579', fontSize: 8, fontWeight: '900', letterSpacing: 0.85 }}>
                  CURRENT TURN
                </Text>
                <Text numberOfLines={1} style={{ marginTop: 2, color: '#241B14', fontSize: 12, fontWeight: '900' }}>
                  {isAiTurn ? 'AI is thinking…' : currentPlayer?.name}
                </Text>
              </View>
              <View style={{ width: 3, height: 27, marginLeft: 5, borderRadius: 2, backgroundColor: '#A96832', opacity: 0.8 }} />
            </LinearGradient>
          </Animated.View>
        </View>

        <View style={{ flex: 1, minWidth: 0, height: 60 }}>
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 4,
              right: 4,
              bottom: 0,
              height: 52,
              borderRadius: 16,
              backgroundColor: '#E7D7C3',
              borderWidth: 1,
              borderColor: '#D8C3A5',
            }}
          />
          <LinearGradient
            colors={['#FFFFFF', '#FFFDFC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flex: 1,
              marginBottom: 5,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              borderRadius: 16,
              borderWidth: 1.2,
              borderColor: '#D8C3A5',
              shadowColor: '#000',
              shadowOpacity: 0.22,
              shadowRadius: 7,
              shadowOffset: { width: 0, height: 4 },
              elevation: 5,
            }}
          >
            <Animated.View
              style={[
                {
                  width: 27,
                  height: 27,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: 8,
                  borderRadius: 9,
                  backgroundColor: '#FBF4EA',
                  borderWidth: 1,
                  borderColor: '#E7D7C3',
                },
                diceIconStyle,
              ]}
            >
              <Dices size={18} color="#A96832" strokeWidth={2.2} />
            </Animated.View>
            <View style={{ flexShrink: 1 }}>
              <Text numberOfLines={1} style={{ color: '#241B14', fontSize: 10, fontWeight: '900' }}>
                Roll the dice
              </Text>
              <Text numberOfLines={1} style={{ marginTop: 2, color: '#8D8579', fontSize: 8, fontWeight: '700' }}>
                to make a move
              </Text>
            </View>
            <View style={{ width: 5, height: 5, marginLeft: 7, borderRadius: 3, backgroundColor: '#A96832', opacity: 0.9 }} />
          </LinearGradient>
        </View>
      </View>
    </View>
  );
}

export function GamePlayerCards({
  players,
  activePlayerId,
  placements = [],
}: {
  players: Player[];
  activePlayerId?: number;
  placements?: Player[];
}) {
  return (
    <View style={{ height: 72, flexDirection: 'row', alignItems: 'stretch', gap: 8, marginTop: 10 }}>
      {players.map((player) => {
        const active = player.id === activePlayerId;
        const placement = placements.findIndex((placedPlayer) => placedPlayer.id === player.id);
        return (
          <LinearGradient
            key={player.id}
            colors={active ? ['#FFF8EE', '#F8E8D3'] : ['#FFFFFF', '#FFFDFC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              flex: 1,
              minWidth: 0,
              paddingHorizontal: 5,
              paddingBottom: 5,
              borderRadius: 14,
              borderWidth: active ? 1.5 : 1,
              borderColor: active ? '#A96832' : '#E7D7C3',
              justifyContent: 'center',
              shadowColor: '#A96832',
              shadowOpacity: active ? 0.16 : 0.08,
              shadowRadius: active ? 8 : 4,
              shadowOffset: { width: 0, height: 3 },
              elevation: active ? 4 : 2,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
              <View style={{ width: 11, height: 11, marginRight: 5, borderRadius: 6, backgroundColor: player.color, borderWidth: 1.2, borderColor: '#FFFFFF', shadowColor: player.color, shadowOpacity: 0.65, shadowRadius: 3, elevation: 2 }} />
              <Text numberOfLines={1} style={{ flexShrink: 1, color: '#241B14', fontSize: 11, fontWeight: '900' }}>
                {player.name}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 2 }}>
              <Text style={{ color: '#8D8579', fontSize: 7, fontWeight: '900', letterSpacing: 0.8 }}>
                {placement >= 0 ? `${placement + 1}${placement === 0 ? 'ST' : placement === 1 ? 'ND' : placement === 2 ? 'RD' : 'TH'}` : 'POS'}
              </Text>
              <Text style={{ marginLeft: 4, color: '#A96832', fontSize: 10, fontWeight: '900' }}>
                {String(player.position).padStart(2, '0')}
              </Text>
            </View>
            <View style={{ position: 'absolute', left: 8, right: 8, bottom: 4, height: 2, borderRadius: 2, overflow: 'hidden', backgroundColor: '#EDE2D2' }}>
              <View style={{ width: `${player.position}%`, height: '100%', borderRadius: 2, backgroundColor: player.color }} />
            </View>
          </LinearGradient>
        );
      })}
    </View>
  );
}

export function GameModeScreen({
  isAiMode,
}: {
  isAiMode: boolean;
}) {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const { balance: coinBalance, refreshBalance } = useCoinWallet();
  const [playerCount, setPlayerCount] = useState(isAiMode ? 2 : 4);
  const [names, setNames] = useState(['', '', '', '']);
  const [started, setStarted] = useState(false);
  const [players, setPlayers] = useState<Player[]>(() => isAiMode ? [
    { id: 0, name: 'You', position: 1, color: PLAYER_COLORS[0] },
    { id: 1, name: 'AI', position: 1, color: PLAYER_COLORS[1] },
  ] : []);
  const [currentTurn, setCurrentTurn] = useState(0);
  const [dice, setDice] = useState(1);
  const [rollKey, setRollKey] = useState(0);
  const [boardSize, setBoardSize] = useState({ width: 0, height: 0 });
  const [placements, setPlacements] = useState<Player[]>([]);
  const [isMoving, setIsMoving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error'>('saving');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [exitConfirmationVisible, setExitConfirmationVisible] = useState(false);
  const [resumeDraft, setResumeDraft] = useState<AiMatchDraft | null>(null);
  const [resumePromptReady, setResumePromptReady] = useState(!isAiMode);
  const [resumePromptVisible, setResumePromptVisible] = useState(false);
  const [clientMatchId, setClientMatchId] = useState(() => createClientMatchId());
  const clientMatchIdRef = useRef(clientMatchId);
  const matchStartedAt = useRef<number | null>(null);
  const matchCompletedAt = useRef<string | null>(null);
  const saveAttempted = useRef(false);
  const movementLock = useRef(false);
  const gameSessionRef = useRef(0);
  const aiStartChecked = useRef(false);

  const handleBoardLayout = useCallback((event: LayoutChangeEvent) => {
    setBoardSize({
      width: event.nativeEvent.layout.width,
      height: event.nativeEvent.layout.height,
    });
  }, []);

  const updateName = (index: number, name: string) => {
    setNames((current) => current.map((value, position) => (position === index ? name : value)));
  };

  const startGame = useCallback(async () => {
    stopStepSound();
    if (isAiMode && !isGuest) {
      try {
        const balance = await refreshBalance();
        if (balance < AI_MINIMUM_BALANCE) {
          Alert.alert(
            'Not enough coins',
            `You need at least ${AI_MINIMUM_BALANCE} coins to start an AI game.`,
            [{ text: 'OK', onPress: () => router.replace('/home') }],
          );
          return;
        }
      } catch (error) {
        Alert.alert(
          'Could not check coin balance',
          error instanceof Error ? error.message : 'Please try again.',
          [{ text: 'OK', onPress: () => router.replace('/home') }],
        );
        return;
      }
    }

    setPlayers(isAiMode
      ? [
          { id: 0, name: 'You', position: 1, color: PLAYER_COLORS[0] },
          { id: 1, name: 'AI', position: 1, color: PLAYER_COLORS[1] },
        ]
      : Array.from({ length: playerCount }, (_, index) => ({
          id: index,
          name: names[index].trim() || `Player ${index + 1}`,
          position: 1,
          color: PLAYER_COLORS[index],
        })));
    setCurrentTurn(0);
    setDice(1);
    setRollKey(0);
    setPlacements([]);
    setIsMoving(false);
    setExitConfirmationVisible(false);
    gameSessionRef.current += 1;
    movementLock.current = false;
    const nextClientMatchId = createClientMatchId();
    clientMatchIdRef.current = nextClientMatchId;
    setClientMatchId(nextClientMatchId);
    matchStartedAt.current = Date.now();
    matchCompletedAt.current = null;
    saveAttempted.current = false;
    setSaveStatus('saving');
    setSaveError(null);
    setStarted(true);
  }, [isAiMode, isGuest, names, playerCount, refreshBalance, router]);

  useEffect(() => {
    if (!isAiMode || (!user?.id && !isGuest) || aiStartChecked.current) return;
    aiStartChecked.current = true;
    if (!isGuest) {
      const timer = setTimeout(() => void startGame(), 0);
      return () => clearTimeout(timer);
    }
    let active = true;
    void loadAiMatchDraft().then((draft) => {
      if (!active) return;
      if (draft) {
        setResumeDraft(draft);
        setResumePromptVisible(true);
        setResumePromptReady(true);
      } else {
        setResumePromptReady(true);
        void startGame();
      }
    }).catch((error: unknown) => {
      console.error('[ai-game] Could not load unfinished match', error);
      if (active) {
        setResumePromptReady(true);
        void startGame();
      }
    });
    return () => { active = false; };
  }, [isAiMode, isGuest, startGame, user?.id]);

  const resumePreviousGame = useCallback(() => {
    if (!resumeDraft) return;
    setPlayers(resumeDraft.players);
    setCurrentTurn(resumeDraft.currentTurn);
    setDice(resumeDraft.dice);
    setRollKey(resumeDraft.rollKey);
    setPlacements(resumeDraft.placements);
    setIsMoving(false);
    clientMatchIdRef.current = resumeDraft.clientMatchId;
    setClientMatchId(resumeDraft.clientMatchId);
    matchStartedAt.current = resumeDraft.startedAt;
    matchCompletedAt.current = null;
    saveAttempted.current = false;
    setSaveStatus('saving');
    setSaveError(null);
    movementLock.current = false;
    setStarted(true);
    setResumePromptVisible(false);
    setResumePromptReady(true);
  }, [resumeDraft]);

  const startNewAfterResumePrompt = useCallback(() => {
    setResumePromptVisible(false);
    setResumeDraft(null);
    void discardAiMatchDraft().catch((error: unknown) => console.error('[ai-game] Could not discard unfinished match', error));
    setResumePromptReady(true);
    void startGame();
  }, [startGame]);

  useEffect(() => {
    if (!isAiMode || !isGuest || !started || isMoving || matchCompletedAt.current) return;
    void saveAiMatchDraft({
      version: 1,
      clientMatchId,
      startedAt: matchStartedAt.current ?? Date.now(),
      players,
      currentTurn,
      dice,
      rollKey,
      placements,
    }).catch((error: unknown) => console.error('[ai-game] Could not save unfinished match', error));
  }, [clientMatchId, currentTurn, dice, isAiMode, isGuest, isMoving, placements, players, rollKey, started]);

  const rollDice = useCallback(async () => {
    if (!players.length || placements.length >= players.length - 1 || movementLock.current) return;

    movementLock.current = true;
    setIsMoving(true);
    const activeGameSession = gameSessionRef.current;
    try {
      const player = players[currentTurn];
      if (!player) return;

      // Both human and AI turns use the same uniform 1–6 die roll.
      const roll = Math.floor(Math.random() * 6) + 1;
      void playDiceRollSound();
      setDice(roll);
      setRollKey((key) => key + 1);
      await wait(DICE_SPIN_DURATION_MS);
      await wait(DICE_TO_TOKEN_DELAY_MS);
      if (gameSessionRef.current !== activeGameSession) return;

      const landingPosition = player.position + roll;
      if (landingPosition > 100) {
        setCurrentTurn(getNextActiveTurn(
          currentTurn,
          players,
          placements.map((placedPlayer) => placedPlayer.id),
        ));
        return;
      }

      for (let position = player.position + 1; position <= landingPosition; position += 1) {
        if (gameSessionRef.current !== activeGameSession) return;
        void playStepSound();
        setPlayers((currentPlayers) =>
          currentPlayers.map((currentPlayer) =>
            currentPlayer.id === player.id ? { ...currentPlayer, position } : currentPlayer,
          ),
        );
        await wait(TOKEN_STEP_DURATION_MS);
      }
      if (gameSessionRef.current !== activeGameSession) return;

      const landing = resolveLanding(landingPosition, true, true);
      if (landing.position !== landingPosition) {
        setPlayers((currentPlayers) =>
          currentPlayers.map((currentPlayer) =>
            currentPlayer.id === player.id
              ? { ...currentPlayer, position: landing.position }
              : currentPlayer,
          ),
        );
        await wait(TOKEN_SPECIAL_MOVE_DURATION_MS);
      }
      if (gameSessionRef.current !== activeGameSession) return;

      if (landing.position === 100) {
        const finishedPlayer = { ...player, position: 100 };
        const finishedPlayerIds = [...placements.map((placedPlayer) => placedPlayer.id), player.id];
        setPlacements((currentPlacements) => [...currentPlacements, finishedPlayer]);
        setCurrentTurn(getNextActiveTurn(currentTurn, players, finishedPlayerIds));
        return;
      }

      setCurrentTurn(getNextActiveTurn(
        currentTurn,
        players,
        placements.map((placedPlayer) => placedPlayer.id),
      ));
    } finally {
      await waitForStepSounds();
      if (gameSessionRef.current === activeGameSession) {
        movementLock.current = false;
        setIsMoving(false);
      }
    }
  }, [currentTurn, placements, players]);

  useEffect(() => {
    if (!isAiMode || !started || placements.length >= players.length - 1 || isMoving || currentTurn !== 1) return;
    const timeout = setTimeout(() => {
      void rollDice();
    }, AI_TURN_DELAY_MS);
    return () => clearTimeout(timeout);
  }, [currentTurn, isAiMode, isMoving, placements.length, players.length, rollDice, started]);

  const matchIsOver = players.length > 0 && placements.length >= players.length - 1;
  const requestExitConfirmation = useCallback(() => {
    setExitConfirmationVisible(true);
  }, []);
  const continuePlaying = useCallback(() => {
    setExitConfirmationVisible(false);
  }, []);
  const exitGame = useCallback(() => {
    stopStepSound();
    gameSessionRef.current += 1;
    movementLock.current = false;
    setExitConfirmationVisible(false);
    router.back();
  }, [router]);

  useEffect(() => {
    if (!started || matchIsOver) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      requestExitConfirmation();
      return true;
    });
    return () => subscription.remove();
  }, [matchIsOver, requestExitConfirmation, started]);

  const finalPlacements = useMemo(
    () => matchIsOver
      ? [
          ...placements,
          ...players.filter((player) => !placements.some((placedPlayer) => placedPlayer.id === player.id)),
        ]
      : placements,
    [matchIsOver, placements, players],
  );

  const saveCompletedMatch = useCallback(async () => {
    if (!matchIsOver || saveAttempted.current) return;
    const savingMatchId = clientMatchId;
    const completedAt = matchCompletedAt.current ?? new Date().toISOString();
    const startedAtMs = matchStartedAt.current;
    matchCompletedAt.current = completedAt;

    if (isGuest) {
      saveAttempted.current = true;
      setSaveStatus('saved');
      setSaveError(null);
      return;
    }

    if (!user?.id || startedAtMs === null) {
      setSaveStatus('error');
      setSaveError(startedAtMs === null
        ? 'The match start time is unavailable.'
        : 'You must be signed in to save match results.');
      return;
    }

    saveAttempted.current = true;
    setSaveStatus('saving');
    setSaveError(null);
    try {
      await saveGameResult({
        clientMatchId: savingMatchId,
        mode: isAiMode ? 'ai' : 'friends',
        startedAt: new Date(startedAtMs).toISOString(),
        completedAt,
        durationSeconds: Math.max(
          0,
          Math.floor((Date.parse(completedAt) - startedAtMs) / 1000),
        ),
        players: finalPlacements,
      });
      if (clientMatchIdRef.current !== savingMatchId) return;
      setSaveStatus('saved');
      void refreshBalance().catch((error: unknown) => {
        console.error('[coin-wallet] Could not refresh balance after game result', error);
      });
    } catch (error) {
      if (clientMatchIdRef.current !== savingMatchId) return;
      saveAttempted.current = false;
      setSaveStatus('error');
      setSaveError(getSaveErrorMessage(error));
    }
  }, [clientMatchId, finalPlacements, isAiMode, isGuest, matchIsOver, refreshBalance, user]);

  useEffect(() => {
    if (!matchIsOver) return;
    if (isAiMode && isGuest) {
      void discardAiMatchDraft().catch((error: unknown) => console.error('[ai-game] Could not clear completed match draft', error));
    }
    const timeout = setTimeout(() => {
      void saveCompletedMatch();
    }, 0);
    return () => clearTimeout(timeout);
  }, [isAiMode, isGuest, matchIsOver, saveCompletedMatch]);

  if (matchIsOver) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <WinnerPanel
          winner={finalPlacements[0]}
          placements={finalPlacements}
          saveStatus={saveStatus}
          saveError={saveError}
          onRetrySave={() => void saveCompletedMatch()}
          onPlayAgain={() => void startGame()}
          onHome={() => router.replace('/home')}
          coinBalance={coinBalance}
          aiMode={isAiMode}
          aiHumanWon={isAiMode ? finalPlacements[0]?.id === 0 : false}
        />
      </SafeAreaView>
    );
  }

  if (isAiMode && !started && !resumePromptReady) {
    return (
      <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <Text style={{ color: '#241B14', fontSize: 17, fontWeight: '900' }}>Checking coin balance…</Text>
      </SafeAreaView>
    );
  }

  if (isAiMode && !started) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <ResumeMatchModal visible={resumePromptVisible} onResume={resumePreviousGame} onNewGame={startNewAfterResumePrompt} />
      </SafeAreaView>
    );
  }

  if (started) {
    const currentPlayer = players[currentTurn];
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <GameBackdrop />
        <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: 12, paddingBottom: 5 }}>
          <GameStatusPanel
            currentPlayer={currentPlayer}
            onBack={requestExitConfirmation}
            isAiMode={isAiMode}
            isAiTurn={isAiMode && currentTurn === 1}
            coinBalance={coinBalance}
          />

          <View style={{ flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 }}>
            <FriendsBoard
              players={players}
              activePlayerId={currentPlayer?.id}
              onLayout={handleBoardLayout}
              size={boardSize}
            />
          </View>

          <View style={{ height: 92, alignItems: 'center', justifyContent: 'center' }}>
            <View style={{ position: 'absolute', bottom: 11, width: 92, height: 15, borderRadius: 50, backgroundColor: 'rgba(2,19,16,0.72)', borderWidth: 1, borderColor: 'rgba(222,196,129,0.32)' }} />
            <View style={{ position: 'absolute', bottom: 13, width: 76, height: 12, borderRadius: 50, backgroundColor: 'rgba(83,156,102,0.7)', shadowColor: '#7FC96A', shadowOpacity: 0.85, shadowRadius: 8, elevation: 4 }} />
            <Pressable
              hapticFeedback="medium"
              onPress={rollDice}
              disabled={isMoving || (isAiMode && currentTurn !== 0)}
              accessibilityRole="button"
              accessibilityLabel={isAiMode && currentTurn !== 0 ? 'AI is rolling the dice' : 'Tap the dice to roll'}
              accessibilityState={{ disabled: isMoving || (isAiMode && currentTurn !== 0) }}
              hitSlop={8}
              style={{ alignItems: 'center', justifyContent: 'center' }}
            >
              <AnimatedDice value={dice} rollKey={rollKey} />
            </Pressable>
          </View>

          <GamePlayerCards
            players={players}
            activePlayerId={currentPlayer?.id}
            placements={placements}
          />

        </View>
        <ExitGameConfirmationModal
          visible={exitConfirmationVisible}
          onContinue={continuePlaying}
          onExit={exitGame}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <View style={{ flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}
          style={{ flex: 1 }}
        >
          <View style={{ height: 76, flexDirection: 'row', alignItems: 'center' }}>
            <BackButton onPress={() => router.back()} accessibilityLabel="Go back" />
            <View style={{ flex: 1, alignItems: 'center', marginRight: 40 }}>
              <Text style={{ color: '#241B14', fontSize: 22, fontWeight: '900', letterSpacing: -0.4 }}>
                Play with Friends
              </Text>
              <Text style={{ marginTop: 3, color: '#8D8579', fontSize: 12, fontWeight: '700', letterSpacing: 0.15 }}>
                Local Multiplayer • Same Device
              </Text>
            </View>
          </View>

          <View style={{ height: 80, marginTop: 8, marginBottom: 6, alignItems: 'center', justifyContent: 'flex-start' }}>
            <View style={{ width: 188, height: 72, alignItems: 'center', justifyContent: 'flex-start' }}>
              <View style={{ position: 'absolute', bottom: 3, width: 112, height: 16, borderRadius: 60, backgroundColor: 'rgba(0,19,16,0.58)', transform: [{ scaleX: 1.35 }] }} />
              <View style={{ width: 154, height: 70, flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'center' }}>
                <PremiumDice value={5} rotate={-14} offsetY={5} />
                <PremiumDice value={3} rotate={8} offsetY={-7} />
                <PremiumDice value={2} rotate={15} offsetY={4} />
              </View>
            </View>
          </View>

          <LinearGradient
            colors={['#FFFFFF', '#FFFDFC']}
            style={{
              minHeight: 118,
              justifyContent: 'center',
              borderRadius: 18,
              borderWidth: 1,
              borderColor: '#E7D7C3',
              paddingHorizontal: 14,
              paddingVertical: 12,
              shadowColor: '#A96832',
              shadowOpacity: 0.10,
              shadowRadius: 10,
              shadowOffset: { width: 0, height: 5 },
              elevation: 5,
            }}
          >
            <Text style={{ marginBottom: 12, color: '#241B14', fontSize: 17, fontWeight: '900', letterSpacing: -0.2 }}>
              Select Number of Players
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {[2, 3, 4].map((count) => {
                const selected = playerCount === count;
                return (
                  <Pressable
                    key={count}
                    onPress={() => setPlayerCount(count)}
                    style={{
                      flex: 1,
                      height: 54,
                      borderRadius: 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: selected ? '#A96832' : '#FBF4EA',
                      borderWidth: 1,
                      borderColor: selected ? '#A96832' : '#E7D7C3',
                      shadowColor: selected ? '#A96832' : '#241B14',
                      shadowOpacity: selected ? 0.20 : 0.06,
                      shadowRadius: selected ? 9 : 4,
                      elevation: selected ? 6 : 2,
                    }}
                  >
                    <Text style={{ color: selected ? '#FFFFFF' : '#241B14', fontSize: 21, fontWeight: '900' }}>
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </LinearGradient>

          <Text style={{ marginTop: 16, marginBottom: 10, color: '#241B14', fontSize: 17, fontWeight: '900', letterSpacing: -0.2 }}>
            Enter Player Names
          </Text>

          {Array.from({ length: playerCount }, (_, index) => (
            <LinearGradient
              key={index}
              colors={['#FFFFFF', '#FFFDFC']}
              style={{
                height: 66,
                marginBottom: 10,
                flexDirection: 'row',
                alignItems: 'center',
                borderRadius: 13,
                borderWidth: 1,
                borderColor: '#E7D7C3',
                paddingHorizontal: 10,
                shadowColor: '#A96832',
                shadowOpacity: 0.08,
                shadowRadius: 5,
                shadowOffset: { width: 0, height: 3 },
                elevation: 3,
              }}
            >
              <LinearGradient
                colors={['#FBF4EA', '#F7EADB']}
                style={{ width: 42, height: 42, marginRight: 7, borderRadius: 21, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E7D7C3' }}
              >
                <UserRound
                  size={34}
                  color={AVATAR_COLORS[index]}
                  fill={AVATAR_COLORS[index]}
                  strokeWidth={1.2}
                />
              </LinearGradient>
              <Text style={{ width: 64, color: '#241B14', fontSize: 13, fontWeight: '800' }}>
                Player {index + 1}
              </Text>
              <TextInput
                value={names[index]}
                onChangeText={(value) => updateName(index, value)}
                style={{
                  flex: 1,
                  height: 46,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#E7D7C3',
                  backgroundColor: '#FDF6ED',
                  paddingHorizontal: 12,
                  color: '#241B14',
                  fontSize: 16,
                  fontWeight: '800',
                }}
                maxLength={16}
                placeholder={`Player ${index + 1}`}
                placeholderTextColor="#8D8579"
              />
            </LinearGradient>
          ))}

          <Pressable
            hapticFeedback="medium"
            onPress={startGame}
            style={{
              height: 62,
              marginTop: 8,
              borderRadius: 31,
              shadowColor: '#000',
              shadowOpacity: 0.55,
              shadowRadius: 9,
              shadowOffset: { width: 0, height: 5 },
              elevation: 8,
            }}
          >
            <LinearGradient
              colors={['#C98A43', '#A96832', '#8C5535']}
              locations={[0, 0.62, 1]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                height: 62,
                borderRadius: 31,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                borderWidth: 2,
                borderColor: '#D7B493',
              }}
            >
              <Text style={{ fontSize: 19, lineHeight: 24, color: '#FFFFFF' }}>▶</Text>
              <Text style={{ marginLeft: 10, color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 0.2 }}>
                Start Game
              </Text>
            </LinearGradient>
          </Pressable>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

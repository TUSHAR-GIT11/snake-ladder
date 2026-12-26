import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, ScrollView, Share, StatusBar, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowLeft, ArrowRight, Check, Crown, Hash, LogIn, Plus, Share2, UsersRound, X } from 'lucide-react-native';
import { HomeBackground } from '@/components/home/home-background';
import { BackButton } from '@/components/ui/back-button';
import { OnlineMultiplayerIllustration } from '@/components/game/OnlineMultiplayerIllustration';
import { GameBoardIllustration } from '@/components/game/GameBoardIllustration';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import {
  cancelOnlineCoinRoom,
  createOnlineCoinRoom,
  fetchCoinGameState,
  joinOnlineCoinRoom,
  newCoinGameRequestId,
  setOnlineCoinRoomSize,
  startOnlineCoinRoom,
  type CoinGamePlayer,
} from '@/services/coin-games';

export default function OnlineMultiplayerScreen() {
  const router = useRouter();
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  const { isGuest } = useAuth();
  const { refreshBalance } = useCoinWallet();
  const [createRoomVisible, setCreateRoomVisible] = useState(false);
  const [joinRoomVisible, setJoinRoomVisible] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomId, setRoomId] = useState<string | null>(null);
  const [playerCount, setPlayerCount] = useState(4);
  const [roomPlayers, setRoomPlayers] = useState<CoinGamePlayer[]>([]);
  const [isRequestPending, setIsRequestPending] = useState(false);
  const createRequestId = useRef(newCoinGameRequestId());
  const freshRequestId = useRef<string | null>(null);
  const requestLock = useRef(false);

  useEffect(() => {
    if (!fresh || fresh === freshRequestId.current) return;
    freshRequestId.current = fresh;
    requestLock.current = false;
    setCreateRoomVisible(false);
    setJoinRoomVisible(false);
    setJoinCode('');
    setRoomCode('');
    setRoomId(null);
    setPlayerCount(4);
    setRoomPlayers([]);
    setIsRequestPending(false);
    createRequestId.current = newCoinGameRequestId();
  }, [fresh]);

  const openCreateRoom = async () => {
    if (requestLock.current) return;
    requestLock.current = true;
    setIsRequestPending(true);
    let createdRoomId: string | null = null;
    try {
      createdRoomId = await createOnlineCoinRoom(createRequestId.current, playerCount);
      setRoomId(createdRoomId);
      setCreateRoomVisible(true);
      void refreshBalance().catch((error: unknown) => {
        console.error('[coin-wallet] Could not refresh balance after room creation', error);
      });
      const state = await fetchCoinGameState(createdRoomId);
      setRoomCode(state.room_code ?? '');
      setRoomPlayers(state.players);
      setPlayerCount(state.player_limit);
    } catch (error) {
      if (createdRoomId) {
        Alert.alert('Room created', 'The room is syncing. Its code will appear when the server responds.');
      } else {
        Alert.alert('Could not create room', error instanceof Error ? error.message : 'Please try again.');
      }
    } finally {
      requestLock.current = false;
      setIsRequestPending(false);
    }
  };

  const shareRoom = async () => {
    try {
      await Share.share({
        title: 'Join my Snake & Ladder room',
        message: `Join my Snake & Ladder room with code ${roomCode}`,
      });
    } catch {
      Alert.alert('Could not share room', 'Please try again.');
    }
  };

  const closeCreateRoom = async () => {
    if (!roomId || requestLock.current) return;
    requestLock.current = true;
    setIsRequestPending(true);
    try {
      await cancelOnlineCoinRoom(roomId);
      setCreateRoomVisible(false);
      setRoomId(null);
      setRoomCode('');
      setRoomPlayers([]);
      createRequestId.current = newCoinGameRequestId();
    } catch (error) {
      Alert.alert('Could not cancel room', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      requestLock.current = false;
      setIsRequestPending(false);
    }
  };

  const startRoom = async () => {
    if (!roomId || roomPlayers.length !== playerCount || requestLock.current) return;
    requestLock.current = true;
    setIsRequestPending(true);
    try {
      await startOnlineCoinRoom(roomId);
      setCreateRoomVisible(false);
      router.push({ pathname: '/game/online-room', params: { roomId } });
    } catch (error) {
      Alert.alert('Could not start game', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      requestLock.current = false;
      setIsRequestPending(false);
    }
  };

  const openJoinRoom = () => {
    setJoinCode('');
    setJoinRoomVisible(true);
  };

  const closeJoinRoom = () => {
    setJoinRoomVisible(false);
    setJoinCode('');
  };

  const joinRoom = async () => {
    const normalizedCode = joinCode.trim().toUpperCase();

    if (requestLock.current) return;
    if (normalizedCode.length !== 10) {
      Alert.alert('Invalid room code', 'Enter the 10-character room code to continue.');
      return;
    }

    requestLock.current = true;
    setIsRequestPending(true);
    try {
      const joinedRoomId = await joinOnlineCoinRoom(normalizedCode);
      setJoinRoomVisible(false);
      setJoinCode('');
      router.push({ pathname: '/game/online-room', params: { roomId: joinedRoomId } });
    } catch (error) {
      Alert.alert('Could not join room', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      requestLock.current = false;
      setIsRequestPending(false);
    }
  };

  const changePlayerCount = async (count: number) => {
    if (!roomId || requestLock.current) return;
    requestLock.current = true;
    setIsRequestPending(true);
    try {
      await setOnlineCoinRoomSize(roomId, count);
      setPlayerCount(count);
    } catch (error) {
      Alert.alert('Could not change room size', error instanceof Error ? error.message : 'Please try again.');
    } finally {
      requestLock.current = false;
      setIsRequestPending(false);
    }
  };

  useEffect(() => {
    if (!createRoomVisible || !roomId) return;
    let active = true;
    const refreshRoom = async () => {
      try {
        const state = await fetchCoinGameState(roomId);
        if (active) {
          setRoomCode(state.room_code ?? '');
          setRoomPlayers(state.players);
          setPlayerCount(state.player_limit);
        }
      } catch (error) {
        console.error('[online-room] Could not refresh waiting room', error);
      }
    };
    const interval = setInterval(() => void refreshRoom(), 2000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [createRoomVisible, roomId]);

  if (isGuest) {
    return (
      <SafeAreaView className="flex-1 bg-[#FDF6ED]" edges={['top', 'bottom']}>
        <StatusBar barStyle="dark-content" />
        <HomeBackground />
        <View className="flex-1 items-center justify-center px-7">
          <View className="mb-5 h-16 w-16 items-center justify-center rounded-2xl border border-[#D8C3A5] bg-white">
            <UsersRound size={30} color="#A96832" />
          </View>
          <Text className="text-center text-[23px] font-black text-[#241B14]">Online play needs an account</Text>
          <Text className="mt-2 max-w-[300px] text-center text-[14px] leading-5 text-[#8D8579]">
            Sign in or create an account to create and join online rooms. Offline games are ready for you now.
          </Text>
          <Pressable onPress={() => router.replace('/login')} className="mt-6 h-[52px] w-full max-w-[300px] items-center justify-center rounded-2xl bg-[#A96832]">
            <Text className="text-[15px] font-extrabold text-white">Sign in</Text>
          </Pressable>
          <Pressable onPress={() => router.replace('/home')} className="mt-2 h-[48px] w-full max-w-[300px] items-center justify-center rounded-2xl">
            <Text className="text-[14px] font-bold text-[#A96832]">Back to Home</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#FDF6ED]" edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      {!createRoomVisible ? <HomeBackground /> : null}
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[560px] flex-1 justify-between px-5 pb-8">
          <View className="min-h-[380px] items-center pt-0.5">
            <View className="absolute left-0 top-[14px] z-10">
              <BackButton onPress={() => router.back()} accessibilityLabel="Go back" />
            </View>
            <View className="aspect-square w-[68%] max-w-[190px]">
              <OnlineMultiplayerIllustration />
            </View>
            <Text className="-mt-8 text-center text-[19px] font-black tracking-[0.5px] text-[#241B14]">
              Online Multiplayer
            </Text>
            <Text className="mt-2 max-w-[240px] text-center text-[13px] font-bold leading-[18px] text-[#8D8579]">
              Play Snake &amp; Ladder with {"\n"} friends online
            </Text>
            <Pressable
              onPress={openCreateRoom}
              disabled={isRequestPending}
              className="mt-8 min-h-[82px] w-full max-w-[420px] flex-row items-center rounded-[28px] border border-[#D8C3A5] bg-white px-3.5 py-3 shadow-xl shadow-[#A96832]/15 active:scale-[0.98]"
              accessibilityRole="button"
              accessibilityLabel="Create Room. Create a new game room and invite friends."
            >
              <LinearGradient colors={['#C98A43', '#A96832']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#E7D7C3' }}>
                <Plus size={22} color="#FFFFFF" strokeWidth={2.2} />
              </LinearGradient>
              <View className="ml-3.5 flex-1">
                <Text className="mb-1 text-[9px] font-bold tracking-[1.3px] text-[#A96832]">START A NEW GAME</Text>
                <Text className="text-[15px] font-extrabold tracking-[-0.2px] text-[#241B14]">
                  Create Room
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#8D8579]">
                  Server-backed rooms with verified results
                </Text>
              </View>
              <View className="ml-2 h-8 w-8 items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FBF4EA]">
                <ArrowRight size={17} color="#A96832" />
              </View>
            </Pressable>
            <Pressable
              onPress={openJoinRoom}
              disabled={isRequestPending}
              className="mt-5 min-h-[82px] w-full max-w-[420px] flex-row items-center rounded-[28px] border border-[#D8C3A5] bg-white px-3.5 py-3 shadow-xl shadow-[#A96832]/15 active:scale-[0.98]"
              accessibilityRole="button"
              accessibilityLabel="Join Room. Enter a room code to join a game."
            >
              <LinearGradient colors={['#C98A43', '#A96832', '#8C5535']} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#D7B493' }}>
                <LogIn size={22} color="#FFFFFF" strokeWidth={2.2} />
              </LinearGradient>
              <View className="ml-3.5 flex-1">
                <Text className="mb-1 text-[9px] font-bold tracking-[1.3px] text-[#A96832]">ENTER A ROOM</Text>
                <Text className="text-[15px] font-extrabold tracking-[-0.2px] text-[#241B14]">
                  Join Room
                </Text>
                <Text className="mt-0.5 text-[11px] text-[#8D8579]">
                  Joining a room is free
                </Text>
              </View>
              <View className="ml-2 h-8 w-8 items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FBF4EA]">
                <ArrowRight size={17} color="#A96832" />
              </View>
            </Pressable>
            <GameBoardIllustration />
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={joinRoomVisible}
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={closeJoinRoom}
      >
        <View className="flex-1 items-center justify-center bg-[#241B14]/45 px-4">
          <Pressable
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            onPress={closeJoinRoom}
            accessibilityRole="button"
            accessibilityLabel="Close join room"
          />
          <View className="mx-auto w-full max-w-[560px] rounded-[30px] border border-[#D8C3A5] bg-white px-5 pb-8 pt-3 shadow-2xl shadow-[#A96832]/20">
            <View className="mx-auto mb-5 h-1 w-12 rounded-full bg-[#D8C3A5]" />
            <View className="mb-6 flex-row items-center">
              <Pressable
                onPress={closeJoinRoom}
                className="h-[42px] w-[42px] items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FDF6ED]"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={20} color="#A96832" strokeWidth={2.3} />
              </Pressable>
              <View className="ml-3 flex-1">
                <Text className="text-[20px] font-black text-[#241B14]">Join Room</Text>
                <Text className="mt-0.5 text-[12px] text-[#8D8579]">Enter your friend&apos;s room code</Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-[#FDF6ED]">
                <LogIn size={20} color="#A96832" strokeWidth={2.2} />
              </View>
            </View>

            <View className="rounded-[20px] border border-[#E7D7C3] bg-[#FDF6ED] p-4">
              <View className="mb-3 flex-row items-center">
                <Hash size={16} color="#A96832" strokeWidth={2.4} />
                <Text className="ml-2 text-[11px] font-black tracking-[1.4px] text-[#8D8579]">ROOM CODE</Text>
              </View>
              <TextInput
                value={joinCode}
                onChangeText={(text) => setJoinCode(text.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase())}
                placeholder="AB12CD34EF"
                placeholderTextColor="#8D8579"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={10}
                onSubmitEditing={joinRoom}
                returnKeyType="join"
                accessibilityLabel="Room code"
                className="h-[66px] rounded-[16px] border border-[#D8C3A5] bg-white px-4 text-center text-[20px] font-black tracking-[3px] text-[#241B14]"
              />
              <Text className="mt-3 text-center text-[10px] leading-4 text-[#8D8579]">
                Ask the room host for the 10-character code
              </Text>
            </View>

            <Pressable
              hapticFeedback="medium"
              onPress={joinRoom}
              className="mt-5 h-[56px] flex-row items-center justify-center rounded-[16px] bg-[#A96832] shadow-lg shadow-[#A96832]/20"
              style={({ pressed }) => ({
                opacity: pressed ? 0.92 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              })}
              accessibilityRole="button"
              accessibilityLabel="Join room"
            >
              <Text className="text-[15px] font-black text-white">Join Room</Text>
              <View className="ml-2">
                <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />
              </View>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal
        visible={createRoomVisible}
        animationType="slide"
        transparent
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={closeCreateRoom}
      >
        <View className="flex-1 items-center justify-center bg-[#241B14]/45 px-4">
          <Pressable
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            onPress={closeCreateRoom}
            accessibilityRole="button"
            accessibilityLabel="Close create room"
          />
          <View
            className="mx-auto w-full max-w-[560px] rounded-[30px] border border-[#D8C3A5] bg-white px-5 pt-3 shadow-2xl shadow-[#A96832]/20"
            style={{ maxHeight: '82%' }}
          >
            <View className="mx-auto mb-4 h-1 w-12 rounded-full bg-[#D8C3A5]" />
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerClassName="pb-8"
              bounces={false}
            >
            <View className="mb-5 flex-row items-center">
              <Pressable
                onPress={closeCreateRoom}
                className="h-[42px] w-[42px] items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FDF6ED]"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <ArrowLeft size={21} color="#A96832" strokeWidth={2.3} />
              </Pressable>
              <View className="ml-3 flex-1">
                <Text className="text-[20px] font-black text-[#241B14]">Create Room</Text>
                <Text className="mt-0.5 text-[12px] text-[#8D8579]">
                  30 coins are charged to create a room. The fee is non-refundable, even if you cancel.
                </Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-[#FDF6ED]">
                <Crown size={21} color="#A96832" strokeWidth={2.2} />
              </View>
            </View>

            <View className="rounded-[20px] border border-[#E7D7C3] bg-[#FDF6ED] p-4">
              <View className="mb-3 flex-row items-center justify-between">
                <View>
                  <Text className="text-[10px] font-black tracking-[1.5px] text-[#8D8579]">ROOM CODE</Text>
                  <Text className="mt-1 text-[26px] font-black tracking-[5px] text-[#241B14]">{roomCode}</Text>
                </View>
                <Pressable
                  disabled
                  className="h-11 w-11 items-center justify-center rounded-full border border-[#D8C3A5] bg-white opacity-40"
                  accessibilityLabel="Room code is generated securely"
                >
                  <Hash size={18} color="#A96832" strokeWidth={2.3} />
                </Pressable>
              </View>
              <Pressable
                onPress={shareRoom}
                className="h-[48px] flex-row items-center justify-center rounded-[14px] border border-[#D8C3A5] bg-white"
                accessibilityRole="button"
                accessibilityLabel="Share room code"
              >
                <Share2 size={17} color="#A96832" strokeWidth={2.3} />
                <Text className="ml-2 text-[13px] font-black text-[#A96832]">Invite Friends</Text>
              </Pressable>
            </View>

            <View className="mt-5">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <UsersRound size={18} color="#A96832" strokeWidth={2.2} />
                  <Text className="ml-2 text-[14px] font-black text-[#241B14]">Players</Text>
                </View>
                <Text className="text-[11px] font-bold text-[#8D8579]">{roomPlayers.length} of {playerCount} ready</Text>
              </View>
              <View className="mb-4 flex-row justify-between gap-2">
                {[2, 3, 4].map((count) => (
                  <Pressable
                    key={count}
                    onPress={() => void changePlayerCount(count)}
                    disabled={isRequestPending}
                    className={`h-[42px] flex-1 items-center justify-center rounded-[12px] border ${
                      playerCount === count
                        ? 'border-[#A96832] bg-[#A96832]'
                        : 'border-[#E7D7C3] bg-white'
                    }`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: playerCount === count }}
                  >
                    <Text className={`text-[12px] font-black ${playerCount === count ? 'text-white' : 'text-[#8D8579]'}`}>
                      {count} Players
                    </Text>
                  </Pressable>
                ))}
              </View>

              {Array.from({ length: playerCount }, (_, index) => {
                const player = roomPlayers.find((roomPlayer) => roomPlayer.seat === index + 1);
                return (
                  <View
                    key={index}
                    className={`mb-2 h-[52px] flex-row items-center rounded-[15px] border px-3 ${
                      index === 0 ? 'border-[#D8C3A5] bg-[#FDF6ED]' : 'border-[#E7D7C3] bg-white'
                    }`}
                  >
                    <View className={`h-9 w-9 items-center justify-center rounded-full ${index === 0 ? 'bg-[#A96832]' : 'border border-dashed border-[#D8C3A5]'}`}>
                      {index === 0 ? (
                        <Crown size={17} color="#FFFFFF" fill="#FFFFFF" strokeWidth={1.8} />
                      ) : (
                        <Plus size={16} color="#8D8579" strokeWidth={2} />
                      )}
                    </View>
                    <View className="ml-3 flex-1">
                      <Text className="text-[13px] font-black text-[#241B14]">
                        {player?.player_name ?? `Player ${index + 1}`}
                      </Text>
                      <Text className="mt-0.5 text-[10px] text-[#8D8579]">
                        {player ? (index === 0 ? 'Room host · Ready' : 'Joined · Ready') : 'Waiting to join'}
                      </Text>
                    </View>
                    {player ? (
                      <View className="h-7 w-7 items-center justify-center rounded-full bg-[#A96832]">
                        <Check size={15} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : (
                      <View className="h-2 w-2 rounded-full bg-[#D8C3A5]" />
                    )}
                  </View>
                );
              })}
            </View>

            <Pressable
              hapticFeedback="medium"
              onPress={startRoom}
              disabled={roomPlayers.length !== playerCount || isRequestPending}
              className={`mt-3 h-[56px] flex-row items-center justify-center rounded-[16px] bg-[#A96832] shadow-lg shadow-[#A96832]/20 ${roomPlayers.length === playerCount && !isRequestPending ? 'opacity-100' : 'opacity-50'}`}
              accessibilityRole="button"
              accessibilityLabel="Start game"
            >
              <Text className="text-[15px] font-black text-white">{isRequestPending ? 'Please wait…' : roomPlayers.length === playerCount ? 'Start Game' : 'Waiting for players'}</Text>
            </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

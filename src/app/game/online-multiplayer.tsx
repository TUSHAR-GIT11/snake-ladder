import { useEffect, useRef, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Share, StatusBar, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, ArrowRight, Check, Crown, Hash, LogIn, Plus, Share2, UsersRound, X } from 'lucide-react-native';
import { HomeBackground } from '@/components/home/home-background';
import { BackButton } from '@/components/ui/back-button';
import { OnlineMultiplayerIllustration } from '@/components/game/OnlineMultiplayerIllustration';
import { GameBoardIllustration } from '@/components/game/GameBoardIllustration';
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

  return (
    <SafeAreaView className="flex-1 bg-[#031C19]" edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />
      {!createRoomVisible ? <HomeBackground /> : null}
      <ScrollView
        className="flex-1"
        contentContainerClassName="flex-grow"
        showsVerticalScrollIndicator={false}
      >
        <View className="mx-auto w-full max-w-[560px] flex-1 justify-between px-5 pb-8">
          <View className="min-h-[380px] items-center pt-0.5">
            <View className="absolute left-[-8px] top-[14px] z-10">
              <BackButton onPress={() => router.back()} accessibilityLabel="Go back" />
            </View>
            <View className="aspect-square w-[68%] max-w-[190px]">
              <OnlineMultiplayerIllustration />
            </View>
            <Text className="-mt-8 text-center text-[19px] font-black tracking-[0.5px] text-[#FFF8E8]">
              Online Multiplayer
            </Text>
            <Text className="mt-1 max-w-[240px] text-center text-[12px] leading-[16px] text-[#DCE7DE]">
              Play Snake &amp; Ladder with {"\n"} friends online
            </Text>
            <Pressable
              onPress={openCreateRoom}
              disabled={isRequestPending}
              className="relative mt-8 min-h-[70px] w-full max-w-[420px] flex-row items-center rounded-[18px] border-2 border-[#FFE79A] bg-[#F3B621] px-4 shadow-xl shadow-black/35 active:scale-[0.98]"
              accessibilityRole="button"
              accessibilityLabel="Create Room. Create a new game room and invite friends."
            >
              <View className="absolute left-5 right-5 top-[2px] h-px rounded-full bg-white/55" />
              <View className="mr-3 h-11 w-11 items-center justify-center rounded-full border border-[#FFECA0]/60 bg-[#17452D] shadow-md shadow-black/30">
                <Plus size={25} color="#FFF1AA" strokeWidth={2.8} />
              </View>
              <View className="flex-1 translate-y-1">
                <Text className="text-[16px] font-black tracking-[-0.2px] text-[#183B29]">
                  Create Room
                </Text>
                <Text className="mt-0.5 text-[11px] leading-[15px] text-[#355333]">
                  Server-backed rooms with verified results
                </Text>
              </View>
            </Pressable>
            <Pressable
              onPress={openJoinRoom}
              disabled={isRequestPending}
              className="relative mt-5 min-h-[70px] w-full max-w-[420px] flex-row items-center rounded-[18px] border-2 border-[#D5AF61] bg-[#0A342B] px-4 shadow-xl shadow-black/35 active:scale-[0.98]"
              accessibilityRole="button"
              accessibilityLabel="Join Room. Enter a room code to join a game."
            >
              <View className="absolute left-5 right-5 top-[2px] h-px rounded-full bg-white/20" />
              <View className="h-11 w-11 items-center justify-center rounded-full border border-[#E6BD58]/35 bg-[#123B30]">
                <LogIn size={25} color="#F4C76B" strokeWidth={2.6} />
              </View>
              <View className="ml-3 flex-1 translate-y-1">
                <Text className="text-[16px] font-black tracking-[-0.2px] text-[#FFF8E8]">
                  Join Room
                </Text>
                <Text className="mt-0.5 text-[11px] leading-[15px] text-[#B7C9BC]">
                  Joining a room is free
                </Text>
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
        <View className="flex-1 items-center justify-center bg-[#031C19]/95 px-4">
          <Pressable
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            onPress={closeJoinRoom}
            accessibilityRole="button"
            accessibilityLabel="Close join room"
          />
          <View className="mx-auto w-full max-w-[560px] rounded-[30px] border border-[#F4C76B]/30 bg-[#082B24] px-5 pb-8 pt-3 shadow-2xl shadow-black">
            <View className="mx-auto mb-5 h-1 w-12 rounded-full bg-[#F4C76B]/35" />
            <View className="mb-6 flex-row items-center">
              <Pressable
                onPress={closeJoinRoom}
                className="h-[42px] w-[42px] items-center justify-center rounded-full border border-white/10 bg-white/[0.06]"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <X size={20} color="#FFF8E8" strokeWidth={2.3} />
              </Pressable>
              <View className="ml-3 flex-1">
                <Text className="text-[20px] font-black text-[#FFF8E8]">Join Room</Text>
                <Text className="mt-0.5 text-[12px] text-[#AFC7BB]">Enter your friend&apos;s room code</Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-[#F4C76B]/10">
                <LogIn size={20} color="#F4C76B" strokeWidth={2.2} />
              </View>
            </View>

            <View className="rounded-[20px] border border-[#F4C76B]/25 bg-[#0C4034] p-4">
              <View className="mb-3 flex-row items-center">
                <Hash size={16} color="#F4C76B" strokeWidth={2.4} />
                <Text className="ml-2 text-[11px] font-black tracking-[1.4px] text-[#AFC7BB]">ROOM CODE</Text>
              </View>
              <TextInput
                value={joinCode}
                onChangeText={(text) => setJoinCode(text.replace(/[^a-zA-Z0-9]/g, '').slice(0, 10).toUpperCase())}
                placeholder="AB12CD34EF"
                placeholderTextColor="#789184"
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={10}
                onSubmitEditing={joinRoom}
                returnKeyType="join"
                accessibilityLabel="Room code"
                className="h-[66px] rounded-[16px] border border-[#F4C76B]/35 bg-[#082B24] px-4 text-center text-[20px] font-black tracking-[3px] text-[#FFF8E8]"
              />
              <Text className="mt-3 text-center text-[10px] leading-4 text-[#AFC7BB]">
                Ask the room host for the 10-character code
              </Text>
            </View>

            <Pressable
              onPress={joinRoom}
              className="mt-5 h-[56px] flex-row items-center justify-center rounded-[16px] border-2 border-[#FFE79A] bg-[#F3B621] shadow-lg shadow-black/30"
              style={({ pressed }) => ({
                opacity: pressed ? 0.92 : 1,
                transform: [{ scale: pressed ? 0.99 : 1 }],
              })}
              accessibilityRole="button"
              accessibilityLabel="Join room"
            >
              <Text className="text-[15px] font-black text-[#173A2D]">Join Room</Text>
              <View className="ml-2">
                <ArrowRight size={18} color="#173A2D" strokeWidth={2.5} />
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
        <View className="flex-1 items-center justify-center bg-[#031C19]/95 px-4">
          <Pressable
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            onPress={closeCreateRoom}
            accessibilityRole="button"
            accessibilityLabel="Close create room"
          />
          <View
            className="mx-auto w-full max-w-[560px] rounded-[30px] border border-[#F4C76B]/30 bg-[#082B24] px-5 pt-3 shadow-2xl shadow-black"
            style={{ maxHeight: '82%' }}
          >
            <View className="mx-auto mb-4 h-1 w-12 rounded-full bg-[#F4C76B]/35" />
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerClassName="pb-8"
              bounces={false}
            >
            <View className="mb-5 flex-row items-center">
              <Pressable
                onPress={closeCreateRoom}
                className="h-[42px] w-[42px] items-center justify-center rounded-full border border-white/10 bg-white/[0.06]"
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <ArrowLeft size={21} color="#FFF8E8" strokeWidth={2.3} />
              </Pressable>
              <View className="ml-3 flex-1">
                <Text className="text-[20px] font-black text-[#FFF8E8]">Create Room</Text>
                <Text className="mt-0.5 text-[12px] text-[#AFC7BB]">
                  30 coins are charged to create a room. The fee is non-refundable, even if you cancel.
                </Text>
              </View>
              <View className="h-10 w-10 items-center justify-center rounded-full bg-[#F4C76B]/10">
                <Crown size={21} color="#F4C76B" strokeWidth={2.2} />
              </View>
            </View>

            <View className="rounded-[20px] border border-[#F4C76B]/35 bg-[#0C4034] p-4">
              <View className="mb-3 flex-row items-center justify-between">
                <View>
                  <Text className="text-[10px] font-black tracking-[1.5px] text-[#AFC7BB]">ROOM CODE</Text>
                  <Text className="mt-1 text-[26px] font-black tracking-[5px] text-[#FFF8E8]">{roomCode}</Text>
                </View>
                <Pressable
                  disabled
                  className="h-11 w-11 items-center justify-center rounded-full border border-[#F4C76B]/25 bg-[#123F34] opacity-40"
                  accessibilityLabel="Room code is generated securely"
                >
                  <Hash size={18} color="#F4C76B" strokeWidth={2.3} />
                </Pressable>
              </View>
              <Pressable
                onPress={shareRoom}
                className="h-[48px] flex-row items-center justify-center rounded-[14px] border border-[#F4C76B]/25 bg-[#F4C76B]/10"
                accessibilityRole="button"
                accessibilityLabel="Share room code"
              >
                <Share2 size={17} color="#F4C76B" strokeWidth={2.3} />
                <Text className="ml-2 text-[13px] font-black text-[#F4C76B]">Invite Friends</Text>
              </Pressable>
            </View>

            <View className="mt-5">
              <View className="mb-3 flex-row items-center justify-between">
                <View className="flex-row items-center">
                  <UsersRound size={18} color="#F4C76B" strokeWidth={2.2} />
                  <Text className="ml-2 text-[14px] font-black text-[#FFF8E8]">Players</Text>
                </View>
                <Text className="text-[11px] font-bold text-[#AFC7BB]">{roomPlayers.length} of {playerCount} ready</Text>
              </View>
              <View className="mb-4 flex-row justify-between gap-2">
                {[2, 3, 4].map((count) => (
                  <Pressable
                    key={count}
                    onPress={() => void changePlayerCount(count)}
                    disabled={isRequestPending}
                    className={`h-[42px] flex-1 items-center justify-center rounded-[12px] border ${
                      playerCount === count
                        ? 'border-[#F4C76B] bg-[#F4C76B]'
                        : 'border-white/10 bg-white/[0.04]'
                    }`}
                    accessibilityRole="button"
                    accessibilityState={{ selected: playerCount === count }}
                  >
                    <Text className={`text-[12px] font-black ${playerCount === count ? 'text-[#173A2D]' : 'text-[#C9D8CF]'}`}>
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
                      index === 0 ? 'border-[#F4C76B]/35 bg-[#F4C76B]/10' : 'border-white/[0.08] bg-white/[0.035]'
                    }`}
                  >
                    <View className={`h-9 w-9 items-center justify-center rounded-full ${index === 0 ? 'bg-[#F4C76B]' : 'border border-dashed border-[#AFC7BB]/40'}`}>
                      {index === 0 ? (
                        <Crown size={17} color="#173A2D" fill="#173A2D" strokeWidth={1.8} />
                      ) : (
                        <Plus size={16} color="#AFC7BB" strokeWidth={2} />
                      )}
                    </View>
                    <View className="ml-3 flex-1">
                      <Text className="text-[13px] font-black text-[#FFF8E8]">
                        {player?.player_name ?? `Player ${index + 1}`}
                      </Text>
                      <Text className="mt-0.5 text-[10px] text-[#AFC7BB]">
                        {player ? (index === 0 ? 'Room host · Ready' : 'Joined · Ready') : 'Waiting to join'}
                      </Text>
                    </View>
                    {player ? (
                      <View className="h-7 w-7 items-center justify-center rounded-full bg-[#2E7658]">
                        <Check size={15} color="#FFF8E8" strokeWidth={3} />
                      </View>
                    ) : (
                      <View className="h-2 w-2 rounded-full bg-[#AFC7BB]/35" />
                    )}
                  </View>
                );
              })}
            </View>

            <Pressable
              onPress={startRoom}
              disabled={roomPlayers.length !== playerCount || isRequestPending}
              className={`mt-3 h-[56px] flex-row items-center justify-center rounded-[16px] border-2 border-[#FFE79A] shadow-lg shadow-black/30 ${roomPlayers.length === playerCount && !isRequestPending ? 'bg-[#F3B621]' : 'bg-[#806E3C]'}`}
              accessibilityRole="button"
              accessibilityLabel="Start game"
            >
              <Text className="text-[15px] font-black text-[#173A2D]">{isRequestPending ? 'Please wait…' : roomPlayers.length === playerCount ? 'Start Game' : 'Waiting for players'}</Text>
            </Pressable>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

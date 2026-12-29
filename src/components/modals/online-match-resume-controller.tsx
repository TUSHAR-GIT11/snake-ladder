import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Text, View } from 'react-native';
import { useGlobalSearchParams, useRouter, useSegments } from 'expo-router';
import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useAuth } from '@/contexts/auth-context';
import { getActiveOnlineCoinRoom, leaveOnlineMatch } from '@/services/coin-games';

export function OnlineMatchResumeController() {
  const router = useRouter();
  const segments = useSegments();
  const { resumeCheck } = useGlobalSearchParams<{ resumeCheck?: string }>();
  const { isGuest, loading, user } = useAuth();
  const [candidate, setCandidate] = useState<{ userId: string; roomId: string | null } | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestInFlight = useRef(false);
  const onlineMultiplayerScreen = segments[0] === 'game' && segments[1] === 'online-multiplayer';
  const roomId = candidate && candidate.userId === user?.id && !isGuest ? candidate.roomId : null;
  const handledResumeCheck = useRef<string | null>(null);

  const checkForMatch = useCallback(async () => {
    if (!user || isGuest || !onlineMultiplayerScreen || requestInFlight.current) return;
    requestInFlight.current = true;
    try {
      const activeRoomId = await getActiveOnlineCoinRoom();
      setCandidate({ userId: user.id, roomId: activeRoomId });
      setError(null);
    } catch (lookupError) {
      console.error('[online-match] Could not look up active room', lookupError);
    } finally {
      requestInFlight.current = false;
    }
  }, [isGuest, onlineMultiplayerScreen, user]);

  useEffect(() => {
    if (!resumeCheck || !onlineMultiplayerScreen || loading || !user || isGuest) return;
    if (handledResumeCheck.current === resumeCheck) return;
    handledResumeCheck.current = resumeCheck;
    router.setParams({ resumeCheck: undefined });
    setCandidate(null);
    setError(null);
    void checkForMatch();
  }, [checkForMatch, isGuest, loading, onlineMultiplayerScreen, resumeCheck, router, user]);

  const resumeMatch = () => {
    if (!roomId || !user) return;
    const activeRoomId = roomId;
    setCandidate({ userId: user.id, roomId: null });
    router.replace({ pathname: '/game/online-room', params: { roomId: activeRoomId } });
  };

  const leaveMatch = async () => {
    if (!roomId || !user || isLeaving) return;
    setIsLeaving(true);
    setError(null);
    try {
      await leaveOnlineMatch(roomId, user.id);
      setCandidate({ userId: user.id, roomId: null });
    } catch (leaveError) {
      setError(leaveError instanceof Error ? leaveError.message : 'Could not leave the match. Try again.');
    } finally {
      setIsLeaving(false);
    }
  };

  return (
    <Modal
      visible={Boolean(roomId) && onlineMultiplayerScreen}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={() => undefined}
    >
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36,27,20,0.48)', paddingHorizontal: 24 }}>
        <View style={{ width: '100%', maxWidth: 420, borderRadius: 24, borderWidth: 1, borderColor: '#D8C3A5', backgroundColor: '#FDF6ED', padding: 22, elevation: 16 }}>
          <Text style={{ color: '#241B14', fontSize: 20, fontWeight: '900', textAlign: 'center' }}>
            Online match in progress
          </Text>
          <Text style={{ marginTop: 10, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
            Your match is saved on the server. Resume it with the same players and game state, or leave it to start another room.
          </Text>
          {error ? (
            <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, color: '#A96832', fontSize: 12, textAlign: 'center' }}>
              {error}
            </Text>
          ) : null}
          <View style={{ gap: 10, marginTop: 22 }}>
            <Pressable
              onPress={resumeMatch}
              disabled={isLeaving}
              accessibilityRole="button"
              accessibilityLabel="Resume Match"
              style={{ minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#A96832', opacity: isLeaving ? 0.65 : 1 }}
            >
              <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '900' }}>Resume Match</Text>
            </Pressable>
            <Pressable
              onPress={() => void leaveMatch()}
              disabled={isLeaving}
              accessibilityRole="button"
              accessibilityLabel="Exit Match"
              style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1.5, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF', opacity: isLeaving ? 0.65 : 1 }}
            >
              {isLeaving ? <ActivityIndicator size="small" color="#A96832" /> : null}
              <Text style={{ marginLeft: isLeaving ? 8 : 0, color: '#A96832', fontSize: 14, fontWeight: '900' }}>Exit Match</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

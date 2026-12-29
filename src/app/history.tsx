import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, RefreshControl, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { Bot, Crown, Gamepad2, Globe2, Trophy, UsersRound } from 'lucide-react-native';
import { BackButton } from '@/components/ui/back-button';
import { HomeBackground } from '@/components/home/home-background';
import { useAuth } from '@/contexts/auth-context';
import { fetchMatchHistory, type MatchRecord } from '@/services/game-history';

type HistoryFilter = 'all' | 'wins' | 'other';

function formatDate(value: string | null) {
  if (!value) return 'Date unavailable'
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function rankLabel(rank: number | null) {
  if (rank === null) return 'Completed';
  if (rank === 1) return '1st place';
  if (rank === 2) return '2nd place';
  if (rank === 3) return '3rd place';
  return `${rank}th place`;
}

function modeDetails(mode: string) {
  const normalized = mode.toLowerCase();
  if (normalized === 'ai') {
    return { title: 'Play vs AI', icon: Bot, color: '#9A7038', background: '#F4E8CF' };
  }
  if (normalized === 'online') {
    return { title: 'Online Multiplayer', icon: Globe2, color: '#356C7D', background: '#E3EEF0' };
  }
  return { title: 'Play with Friends', icon: UsersRound, color: '#7A5C9E', background: '#EEE7F4' };
}

export default function HistoryScreen() {
  const router = useRouter();
  const { user, isGuest, loading: authLoading } = useAuth();
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<HistoryFilter>('all');

  const handleBack = useCallback(() => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/home');
  }, [router]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      handleBack();
      return true;
    });
    return () => subscription.remove();
  }, [handleBack]);

  const loadHistory = useCallback(async (refresh = false) => {
    if (!user || isGuest) {
      setMatches([]);
      setError(null);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      setMatches(await fetchMatchHistory());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load your game history.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isGuest, user]);

  useEffect(() => {
    if (authLoading) return;
    const timer = setTimeout(() => {
      void loadHistory();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, loadHistory]);

  const wins = matches.filter((match) => match.rank === 1).length;
  const filteredMatches = matches.filter((match) => {
    if (filter === 'wins') return match.rank === 1;
    if (filter === 'other') return match.rank !== 1;
    return true;
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void loadHistory(true)}
            tintColor="#A96832"
            colors={['#A96832']}
          />
        }
        contentContainerStyle={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 0, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: 58, marginTop: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 0 }}>
            <BackButton onPress={handleBack} accessibilityLabel="Go back" />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ marginTop: 2, color: '#241B14', fontSize: 21, fontWeight: '900', letterSpacing: -0.5 }}>Game History</Text>
          </View>
          <View style={{ position: 'absolute', right: 0, height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF' }}>
            <Trophy size={21} color="#A96832" />
          </View>
        </View>

        <LinearGradient
          colors={['#FFFDF8', '#F7EDE1']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ marginTop: 18, minHeight: 128, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', borderRadius: 26, borderWidth: 1, borderColor: '#DFCCB4', paddingHorizontal: 12 }}
        >
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F1DFC1' }}>
              <Gamepad2 size={19} color="#A96832" />
            </View>
            <Text style={{ marginTop: 8, color: '#241B14', fontSize: 21, fontWeight: '900' }}>{matches.length}</Text>
            <Text style={{ marginTop: 2, color: '#8D8579', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>MATCHES</Text>
          </View>
          <View style={{ height: 70, width: 1, backgroundColor: '#DFCDB7' }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F5E5A9' }}>
              <Crown size={19} color="#9A7038" />
            </View>
            <Text style={{ marginTop: 8, color: '#241B14', fontSize: 21, fontWeight: '900' }}>{wins}</Text>
            <Text style={{ marginTop: 2, color: '#8D8579', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>VICTORIES</Text>
          </View>
          <View style={{ height: 70, width: 1, backgroundColor: '#DFCDB7' }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#E2EDE8' }}>
              <Trophy size={19} color="#557A67" />
            </View>
            <Text style={{ marginTop: 8, color: '#241B14', fontSize: 21, fontWeight: '900' }}>
              {matches.length ? `${Math.round((wins / matches.length) * 100)}%` : '0%'}
            </Text>
            <Text style={{ marginTop: 2, color: '#8D8579', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>WIN RATE</Text>
          </View>
        </LinearGradient>

        <View style={{ marginTop: 20, height: 44, flexDirection: 'row', borderRadius: 16, borderWidth: 1, borderColor: '#DFCDB7', backgroundColor: '#FFFFFF', padding: 4 }}>
          {([
            ['all', 'All matches'],
            ['wins', 'Victories'],
            ['other', 'Other results'],
          ] as const).map(([value, label]) => (
            <Pressable
              key={value}
              onPress={() => setFilter(value)}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={{ flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: filter === value ? '#A96832' : 'transparent' }}
            >
              <Text style={{ color: filter === value ? '#FFFFFF' : '#8D8579', fontSize: 11, fontWeight: '900' }}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {isLoading ? (
          <View style={{ height: 220, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color="#A96832" />
            <Text style={{ marginTop: 12, color: '#8D8579', fontSize: 12, fontWeight: '700' }}>Loading match history...</Text>
          </View>
        ) : error ? (
          <View style={{ marginTop: 14, borderRadius: 22, borderWidth: 1, borderColor: '#E3CDB4', backgroundColor: '#FFFFFF', padding: 18 }}>
            <Text style={{ color: '#241B14', fontSize: 14, fontWeight: '900' }}>History unavailable</Text>
            <Text style={{ marginTop: 6, color: '#8D8579', fontSize: 12, lineHeight: 18 }}>{error}</Text>
          </View>
        ) : filteredMatches.length === 0 ? (
          <View style={{ marginTop: 14, minHeight: 190, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: '#DFCDB7', backgroundColor: '#FFFFFF', padding: 24 }}>
            <View style={{ height: 58, width: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#F4E8CF' }}>
              <Trophy size={26} color="#A96832" />
            </View>
            <Text style={{ marginTop: 14, color: '#241B14', fontSize: 16, fontWeight: '900' }}>
              {filter === 'all' ? 'No completed matches yet' : 'No matches in this category'}
            </Text>
            <Text style={{ marginTop: 6, maxWidth: 280, textAlign: 'center', color: '#8D8579', fontSize: 12, lineHeight: 18 }}>
              {filter === 'all' ? 'Finish a game and your match record will appear here.' : 'Try another filter to see more results.'}
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 14, gap: 10 }}>
            {filteredMatches.map((match, index) => {
              const details = modeDetails(match.mode);
              const ModeIcon = details.icon;
              const isWin = match.rank === 1;
              return (
                <View
                  key={match.id}
                  style={{ minHeight: 82, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', borderRadius: 22, borderWidth: 1, borderColor: isWin ? '#DDBE78' : '#DFCDB7', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 10 }}
                >
                  {isWin ? <View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, backgroundColor: '#C79A46' }} /> : null}
                  <View style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: details.background }}>
                    <ModeIcon size={21} color={details.color} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 11 }}>
                    <Text style={{ color: '#241B14', fontSize: 14, fontWeight: '900' }}>{details.title}</Text>
                    <Text style={{ marginTop: 5, color: '#8D8579', fontSize: 10, fontWeight: '700' }}>
                      {formatDate(match.completedAt)}{match.playerCount ? `  ·  ${match.playerCount} players` : ''}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                    {isWin ? (
                      <View style={{ height: 24, flexDirection: 'row', alignItems: 'center', borderRadius: 12, backgroundColor: '#F4E8BD', paddingHorizontal: 8 }}>
                        <Crown size={12} color="#9A7038" />
                        <Text style={{ marginLeft: 4, color: '#82602A', fontSize: 9, fontWeight: '900' }}>WIN</Text>
                      </View>
                    ) : null}
                    <Text style={{ marginTop: isWin ? 5 : 0, color: isWin ? '#82602A' : '#241B14', fontSize: 11, fontWeight: '900' }}>{rankLabel(match.rank)}</Text>
                    <Text style={{ marginTop: 3, color: '#A9A093', fontSize: 8, fontWeight: '700' }}>#{matches.length - index}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

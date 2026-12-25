import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StatusBar, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { ArrowDownLeft, Coins, Gift, TrendingDown, TrendingUp } from 'lucide-react-native';
import { BackButton } from '@/components/ui/back-button';
import { HomeBackground } from '@/components/home/home-background';
import { useAuth } from '@/contexts/auth-context';
import { fetchWalletHistory, type WalletActivity } from '@/services/wallet-history';

type WalletFilter = 'all' | 'earn' | 'spend';

function formatReason(reason: string) {
  const labels: Record<string, string> = {
    SIGNUP_BONUS: 'Welcome bonus',
    AI_WIN: 'AI match victory',
    AI_LOSS: 'AI match entry',
    ONLINE_RANK_1: 'Online match · 1st place',
    ONLINE_RANK_2: 'Online match · 2nd place',
    ONLINE_RANK_3: 'Online match · 3rd place',
    ONLINE_RANK_4: 'Online match · 4th place',
    ROOM_CREATION: 'Room creation',
    REFERRAL_SENT: 'Friend referral reward',
    REFERRAL_RECEIVED: 'Welcome referral reward',
  };
  return labels[reason] ?? reason.replaceAll('_', ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
}

function formatDate(value: string | null) {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function WalletActivityScreen() {
  const router = useRouter();
  const { user, isGuest, loading: authLoading } = useAuth();
  const [activity, setActivity] = useState<WalletActivity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<WalletFilter>('all');

  const loadActivity = useCallback(async (refresh = false) => {
    if (!user || isGuest) {
      setActivity([]);
      setError(null);
      setIsLoading(false);
      setIsRefreshing(false);
      return;
    }

    if (refresh) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);
    try {
      setActivity(await fetchWalletHistory(user.id));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Could not load wallet activity.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [isGuest, user]);

  useEffect(() => {
    if (authLoading) return;
    const timer = setTimeout(() => {
      void loadActivity();
    }, 0);
    return () => clearTimeout(timer);
  }, [authLoading, loadActivity]);

  const totals = useMemo(() => activity.reduce((result, item) => {
    if (item.transactionType.toUpperCase() === 'EARN') result.earned += item.amount;
    else result.spent += item.amount;
    return result;
  }, { earned: 0, spent: 0 }), [activity]);

  const filteredActivity = activity.filter((item) => {
    const type = item.transactionType.toUpperCase();
    if (filter === 'earn') return type === 'EARN';
    if (filter === 'spend') return type !== 'EARN';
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
            onRefresh={() => void loadActivity(true)}
            tintColor="#A96832"
            colors={['#A96832']}
          />
        }
        contentContainerStyle={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 0, paddingBottom: 36 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: 58, marginTop: 0, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', left: 0 }}>
            <BackButton onPress={() => router.back()} accessibilityLabel="Go back" />
          </View>
          <View style={{ alignItems: 'center' }}>
            <Text style={{ marginTop: 2, color: '#241B14', fontSize: 21, fontWeight: '900', letterSpacing: -0.5 }}>Wallet Activity</Text>
          </View>
          <View style={{ position: 'absolute', right: 0, height: 44, width: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF' }}>
            <Coins size={21} color="#A96832" />
          </View>
        </View>

        <LinearGradient
          colors={['#FFFDF8', '#F5EADF']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ marginTop: 18, minHeight: 128, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', borderRadius: 26, borderWidth: 1, borderColor: '#DFCCB4', paddingHorizontal: 12 }}
        >
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#DDEFE4' }}>
              <TrendingUp size={19} color="#5F9F72" />
            </View>
            <Text style={{ marginTop: 8, color: '#241B14', fontSize: 17, fontWeight: '900' }}>+{totals.earned.toLocaleString()}</Text>
            <Text style={{ marginTop: 2, color: '#8D8579', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>COINS EARNED</Text>
          </View>
          <View style={{ height: 70, width: 1, backgroundColor: '#DFCDB7' }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: 40, width: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#F7DDD3' }}>
              <TrendingDown size={19} color="#D96C55" />
            </View>
            <Text style={{ marginTop: 8, color: '#241B14', fontSize: 17, fontWeight: '900' }}>-{totals.spent.toLocaleString()}</Text>
            <Text style={{ marginTop: 2, color: '#8D8579', fontSize: 9, fontWeight: '800', letterSpacing: 0.8 }}>COINS SPENT</Text>
          </View>
        </LinearGradient>

        <View style={{ marginTop: 20, height: 44, flexDirection: 'row', borderRadius: 16, borderWidth: 1, borderColor: '#DFCDB7', backgroundColor: '#FFFFFF', padding: 4 }}>
          {([
            ['all', 'All activity'],
            ['earn', 'Earned'],
            ['spend', 'Spent'],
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
            <Text style={{ marginTop: 12, color: '#8D8579', fontSize: 12, fontWeight: '700' }}>Loading wallet activity...</Text>
          </View>
        ) : error ? (
          <View style={{ marginTop: 14, borderRadius: 22, borderWidth: 1, borderColor: '#E3CDB4', backgroundColor: '#FFFFFF', padding: 18 }}>
            <Text style={{ color: '#241B14', fontSize: 14, fontWeight: '900' }}>Activity unavailable</Text>
            <Text style={{ marginTop: 6, color: '#8D8579', fontSize: 12, lineHeight: 18 }}>{error}</Text>
          </View>
        ) : filteredActivity.length === 0 ? (
          <View style={{ marginTop: 14, minHeight: 190, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: '#DFCDB7', backgroundColor: '#FFFFFF', padding: 24 }}>
            <View style={{ height: 58, width: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 20, backgroundColor: '#F4E8CF' }}>
              <Coins size={26} color="#A96832" />
            </View>
            <Text style={{ marginTop: 14, color: '#241B14', fontSize: 16, fontWeight: '900' }}>No wallet activity yet</Text>
            <Text style={{ marginTop: 6, maxWidth: 280, textAlign: 'center', color: '#8D8579', fontSize: 12, lineHeight: 18 }}>
              Coin earnings and entries will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ marginTop: 14, overflow: 'hidden', borderRadius: 24, borderWidth: 1, borderColor: '#DFCDB7', backgroundColor: '#FFFFFF' }}>
            {filteredActivity.map((item, index) => {
              const earned = item.transactionType.toUpperCase() === 'EARN';
              return (
                <View
                  key={`${item.reason}-${item.createdAt ?? index}-${index}`}
                  style={{ minHeight: 82, flexDirection: 'row', alignItems: 'center', borderTopWidth: index === 0 ? 0 : 1, borderTopColor: 'rgba(24,55,45,0.08)', paddingHorizontal: 13, paddingVertical: 10 }}
                >
                  <View style={{ height: 48, width: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, backgroundColor: earned ? '#E4F2E8' : '#F7E3DD' }}>
                    {earned
                      ? <Gift size={20} color="#6DAA80" />
                      : <ArrowDownLeft size={20} color="#D96C55" />}
                  </View>
                  <View style={{ flex: 1, marginLeft: 11 }}>
                    <Text numberOfLines={1} style={{ color: '#241B14', fontSize: 13, fontWeight: '900' }}>{formatReason(item.reason)}</Text>
                    <Text style={{ marginTop: 5, color: '#8D8579', fontSize: 10, fontWeight: '700' }}>{formatDate(item.createdAt)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end', marginLeft: 8 }}>
                    <Text style={{ color: earned ? '#4F9667' : '#D56A54', fontSize: 16, fontWeight: '900' }}>
                      {earned ? '+' : '-'}{item.amount.toLocaleString()}
                    </Text>
                    <Text style={{ marginTop: 3, color: '#A9A093', fontSize: 8, fontWeight: '800', letterSpacing: 0.5 }}>
                      {earned ? 'CREDIT' : 'DEBIT'}
                    </Text>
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

import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  Share,
  ScrollView,
  StatusBar,
  Text,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowDownLeft,
  ArrowRight,
  BadgeCheck,
  Bot,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Copy,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  Globe2,
  LogOut,
  Mail,
  Palette,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Share2,
  Sparkles,
  Trophy,
  UserRound,
  UsersRound,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HomeBackground } from '@/components/home/home-background';
import { BackButton } from '@/components/ui/back-button';
import { GameTheme } from '@/constants/game-theme';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { supabase } from '@/lib/supabase';
import { fetchReferralSummary, type ReferralSummary } from '@/services/referrals';

type WalletActivity = {
  amount: number;
  transactionType: string;
  reason: string;
  createdAt: string | null;
};

type MatchRecord = {
  id: string;
  mode: string;
  rank: number | null;
  playerCount: number | null;
  completedAt: string | null;
};

type ProfileData = {
  walletActivity: WalletActivity[];
  matches: MatchRecord[];
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringValue(value: unknown) {
  return typeof value === 'string' ? value : null;
}

function numberValue(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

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
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function rankLabel(rank: number | null) {
  if (rank === null) return 'Completed';
  if (rank === 1) return '1st place';
  if (rank === 2) return '2nd place';
  if (rank === 3) return '3rd place';
  return `${rank}th place`;
}

function SectionHeading({ title, trailing }: { title: string; trailing?: string }) {
  return (
    <View style={{ marginTop: 27, marginBottom: 12, flexDirection: 'row', alignItems: 'center' }}>
      <Text style={{ color: GameTheme.gold, fontSize: 11, fontWeight: '900', letterSpacing: 1.7 }}>
        {title.toUpperCase()}
      </Text>
      <View style={{ flex: 1, height: 1, marginLeft: 12, backgroundColor: 'rgba(244,199,107,0.2)' }} />
      {trailing ? <Text style={{ marginLeft: 10, color: '#91AA9D', fontSize: 10, fontWeight: '700' }}>{trailing}</Text> : null}
    </View>
  );
}

function Panel({ children, style }: { children: React.ReactNode; style?: object }) {
  return (
    <View style={[
      {
        overflow: 'hidden',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.09)',
        backgroundColor: '#182722',
      },
      style,
    ]}>
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const userId = user?.id;
  const { balance, refreshBalance } = useCoinWallet();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [profileData, setProfileData] = useState<ProfileData>({ walletActivity: [], matches: [] });
  const [accountExpanded, setAccountExpanded] = useState(false);
  const [historyExpanded, setHistoryExpanded] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);

  const metadataName: unknown = user?.user_metadata.full_name;
  const displayName = typeof metadataName === 'string' && metadataName.trim()
    ? metadataName.trim()
    : user?.email?.split('@')[0] || 'Player';
  const email = user?.email || 'Email unavailable';
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'P';
  const avatarValue: unknown = user?.user_metadata.avatar_url ?? user?.user_metadata.picture;
  const avatarUrl = typeof avatarValue === 'string' && /^https?:\/\//i.test(avatarValue)
    ? avatarValue
    : null;
  const memberSince = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : 'Recently joined';

  const loadProfileData = useCallback(async () => {
    if (!userId) {
      setIsLoading(false);
      setReferralSummary(null);
      return;
    }

    setIsLoading(true);
    setHistoryError(null);
    setWalletError(null);
    setReferralError(null);
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      const authenticatedUserId = authData.user?.id;
      if (!authenticatedUserId) throw new Error('Sign in to load your match history.');

      try {
        setReferralSummary(await fetchReferralSummary());
      } catch (error) {
        console.error('[profile] Could not load referral details', error);
        setReferralSummary(null);
        setReferralError(error instanceof Error ? error.message : 'Could not load referral details.');
      }

      let transactions: unknown = null;
      try {
        const { data, error } = await supabase
          .from('coin_transactions')
          .select('amount, transaction_type, reason, created_at')
          .eq('user_id', authenticatedUserId)
          .order('created_at', { ascending: false })
          .limit(6);
        if (error) throw error;
        transactions = data;
      } catch (error) {
        console.error('[profile] Could not load wallet activity', error);
        setWalletError(error instanceof Error ? error.message : 'Could not load wallet activity.');
      }

      const matches: MatchRecord[] = [];
      const pageSize = 500;
      for (let offset = 0; ; offset += pageSize) {
        const { data: gameRows, error: gamesError } = await supabase
          .rpc('get_my_completed_games')
          .range(offset, offset + pageSize - 1);
        if (gamesError) throw gamesError;

        const rawGameRows: unknown = gameRows;
        const page: UnknownRecord[] = Array.isArray(rawGameRows)
          ? rawGameRows.filter(isRecord)
          : [];
        page.forEach((row) => {
          const id = stringValue(row.id);
          const mode = stringValue(row.game_mode);
          if (!id || !mode) return;
          matches.push({
            id,
            mode,
            rank: numberValue(row.rank),
            playerCount: numberValue(row.total_players),
            completedAt: stringValue(row.completed_at),
          });
        });
        if (page.length < pageSize) break;
      }

      const rawTransactions: unknown = transactions;
      const walletActivity = (Array.isArray(rawTransactions) ? rawTransactions.filter(isRecord) : [])
        .flatMap((row) => {
          const amount = numberValue(row.amount);
          const transactionType = stringValue(row.transaction_type);
          const reason = stringValue(row.reason);
          if (amount === null || !transactionType || !reason) return [];
          return [{
            amount,
            transactionType,
            reason,
            createdAt: stringValue(row.created_at),
          }];
        });

      setProfileData({ walletActivity, matches });
    } catch (error) {
      setHistoryError(error instanceof Error ? error.message : 'Could not load your match history.');
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    const timer = setTimeout(() => void loadProfileData(), 0);
    return () => clearTimeout(timer);
  }, [loadProfileData]);

  const totalMatches = profileData.matches.length;
  const wins = profileData.matches.filter((match) => match.rank === 1).length;
  const losses = profileData.matches.filter((match) => match.rank !== null && match.rank > 1).length;
  const displayedMatches = historyExpanded ? profileData.matches : profileData.matches.slice(0, 4);
  const authProvider = user?.app_metadata.provider ?? 'email';

  const handleSignOut = async () => {
    setIsSigningOut(true);
    try {
      await signOut();
    } catch (error) {
      Alert.alert(
        'Could not sign out',
        error instanceof Error ? error.message : 'Please try again.',
      );
      setIsSigningOut(false);
    }
  };

  const handleRefresh = async () => {
    try {
      await Promise.all([loadProfileData(), refreshBalance()]);
    } catch (error) {
      Alert.alert('Could not refresh wallet', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  const copyReferralCode = async () => {
    if (!referralSummary) return;
    try {
      await Clipboard.setStringAsync(referralSummary.code);
      Alert.alert('Referral code copied', 'Share it with a friend to invite them.');
    } catch (error) {
      Alert.alert(
        'Could not copy referral code',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  const shareReferralCode = async () => {
    if (!referralSummary) return;
    try {
      await Share.share({
        title: 'Join me for Snake & Ladder',
        message: `Join me for Snake & Ladder! Use my referral code ${referralSummary.code} when you sign up.`,
      });
    } catch (error) {
      Alert.alert(
        'Could not share referral code',
        error instanceof Error ? error.message : 'Please try again.',
      );
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#031C19' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="light-content" />
      <HomeBackground />
      <ScrollView
        contentContainerStyle={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 21, flexDirection: 'row', alignItems: 'center' }}>
          <BackButton onPress={() => router.replace('/home')} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={{ marginTop: 3, color: '#FFF8E8', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 }}>
              Profile
            </Text>
          </View>
        </View>

        <LinearGradient
          colors={['#EFE4C9', '#DCCBA4', '#C7B17D']}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            overflow: 'hidden',
            borderRadius: 26,
            borderWidth: 1,
            borderColor: '#F2D58C',
            padding: 20,
            shadowColor: '#000',
            shadowOpacity: 0.28,
            shadowRadius: 18,
            shadowOffset: { width: 0, height: 10 },
            elevation: 10,
          }}
        >
          <View pointerEvents="none" style={{ position: 'absolute', top: -76, right: -56, width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: 'rgba(23,58,45,0.12)' }} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 82, height: 82, alignItems: 'center', justifyContent: 'center', borderRadius: 44, borderWidth: 2, borderColor: '#B38A3D', backgroundColor: '#183A30' }}>
              {avatarUrl && failedAvatarUrl !== avatarUrl ? (
                <Image
                  source={{ uri: avatarUrl }}
                  onError={() => setFailedAvatarUrl(avatarUrl)}
                  style={{ width: 72, height: 72, borderRadius: 36 }}
                  accessibilityLabel={`${displayName}'s profile picture`}
                />
              ) : (
                <LinearGradient colors={['#246B57', '#0B3A33']} style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 36 }}>
                  <Text style={{ color: GameTheme.gold, fontSize: 27, fontWeight: '900' }}>{initials}</Text>
                </LinearGradient>
              )}
              <View style={{ position: 'absolute', right: -1, bottom: 1, width: 25, height: 25, alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 2, borderColor: '#0B3A33', backgroundColor: GameTheme.gold }}>
                <Sparkles size={12} color="#173A2D" strokeWidth={2.2} />
              </View>
            </View>
            <View style={{ flex: 1, minWidth: 0, marginLeft: 15 }}>
              <Text numberOfLines={1} style={{ color: '#18372D', fontSize: 23, fontWeight: '900', letterSpacing: -0.4 }}>
                {displayName}
              </Text>
              <Text numberOfLines={1} style={{ marginTop: 4, color: '#56695E', fontSize: 12 }}>
                {email}
              </Text>
              <View style={{ alignSelf: 'flex-start', marginTop: 10, flexDirection: 'row', alignItems: 'center', borderRadius: 20, borderWidth: 1, borderColor: 'rgba(23,58,45,0.2)', backgroundColor: 'rgba(23,58,45,0.08)', paddingHorizontal: 9, paddingVertical: 5 }}>
                <BadgeCheck size={12} color="#7B5E27" />
                <Text style={{ marginLeft: 5, color: '#70551F', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>
                    PLAYER PROFILE
                </Text>
              </View>
            </View>
          </View>
          <View style={{ height: 1, marginTop: 18, backgroundColor: 'rgba(23,58,45,0.16)' }} />
          <View style={{ marginTop: 15, flexDirection: 'row', alignItems: 'center' }}>
            <CalendarDays size={14} color="#56695E" />
            <Text style={{ marginLeft: 7, color: '#56695E', fontSize: 11 }}>Playing since {memberSince}</Text>
            <View style={{ flex: 1 }} />
            <Sparkles size={13} color="#7B5E27" />
            <Text style={{ marginLeft: 5, color: '#70551F', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>
              PLAYER
            </Text>
          </View>
        </LinearGradient>

        <SectionHeading title="My Wallet" trailing="SERVER VERIFIED" />
        <LinearGradient
          colors={['#F1E8D3', '#DCD0B2']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ overflow: 'hidden', borderRadius: 21, borderWidth: 1, borderColor: '#D5BC7B', padding: 17 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(123,94,39,0.24)', backgroundColor: 'rgba(123,94,39,0.1)' }}>
              <Coins size={24} color="#8B6828" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: '#68756A', fontSize: 10, fontWeight: '900', letterSpacing: 1.1 }}>AVAILABLE BALANCE</Text>
              <Text accessibilityLiveRegion="polite" style={{ marginTop: 3, color: '#18372D', fontSize: 27, fontWeight: '900' }}>
                {balance === null ? '—' : balance.toLocaleString()}
                <Text style={{ color: '#896923', fontSize: 13 }}> coins</Text>
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(24,55,45,0.14)', paddingTop: 13 }}>
            <View style={{ marginBottom: 9, flexDirection: 'row', alignItems: 'center' }}>
              <Sparkles size={13} color="#8B6828" />
              <Text style={{ marginLeft: 7, color: '#233E33', fontSize: 12, fontWeight: '800' }}>How coins are earned</Text>
            </View>
            <RewardLine icon={<Bot size={14} color="#31724C" />} label="Win against AI" value="+150" />
            <RewardLine icon={<Globe2 size={14} color="#356C7D" />} label="Online · 2 players (1st / 2nd)" value="200 / 50" />
            <RewardLine icon={<UsersRound size={14} color="#356C7D" />} label="Online · 3 players (1st–3rd)" value="200 / 100 / 25" />
            <RewardLine icon={<Trophy size={14} color="#8B6828" />} label="Online · 4 players (1st–4th)" value="200 / 100 / 50 / 25" />
          </View>
        </LinearGradient>

        <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: '#DDE8DF', fontSize: 13, fontWeight: '800' }}>Recent wallet activity</Text>
          {isLoading ? <ActivityIndicator size="small" color={GameTheme.gold} /> : null}
        </View>
        <Panel style={{ marginTop: 9 }}>
          {profileData.walletActivity.length ? profileData.walletActivity.map((item, index) => {
            const earned = item.transactionType.toUpperCase() === 'EARN';
            return (
              <View key={`${item.reason}-${item.createdAt ?? index}-${index}`} style={{ minHeight: 59, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }}>
                <View style={{ width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: earned ? 'rgba(95,197,137,0.12)' : 'rgba(242,139,114,0.12)' }}>
                  {earned ? <Gift size={16} color="#82D7A0" /> : <ArrowDownLeft size={16} color="#F28B72" />}
                </View>
                <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                  <Text numberOfLines={1} style={{ color: '#F5EEDC', fontSize: 12, fontWeight: '800' }}>{formatReason(item.reason)}</Text>
                  <Text style={{ marginTop: 2, color: '#A6B4A9', fontSize: 10 }}>{formatDate(item.createdAt)}</Text>
                </View>
                <Text style={{ color: earned ? '#8DE0A8' : '#FFAD99', fontSize: 13, fontWeight: '900' }}>
                  {earned ? '+' : '-'}{item.amount.toLocaleString()}
                </Text>
              </View>
            );
          }) : (
            <View style={{ padding: 16 }}>
              <Text style={{ color: '#B6C2B8', fontSize: 12 }}>
                {walletError ? 'Wallet activity could not be loaded.' : 'Your coin activity will appear here.'}
              </Text>
            </View>
          )}
        </Panel>

        <SectionHeading title="Career Record" />
        <Panel style={{ padding: 14, backgroundColor: '#E8DFC8', borderColor: '#D2BE8D' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <StatTile label="MATCHES" value={totalMatches} icon={<Gamepad2 size={15} color="#356C7D" />} />
            <View style={{ width: 6 }} />
            <StatTile label="WINS" value={wins} icon={<Crown size={15} color="#8B6828" />} />
            <View style={{ width: 6 }} />
            <StatTile label="LOSSES" value={losses} icon={<ArrowDownLeft size={15} color="#E74C3C" />} />
          </View>
        </Panel>

        <SectionHeading title="Invite a Friend" />
        <LinearGradient
          colors={['#37313B', '#252832']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ borderRadius: 20, borderWidth: 1, borderColor: 'rgba(244,199,107,0.24)', padding: 15 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(244,199,107,0.12)' }}>
              <Share2 size={20} color={GameTheme.gold} />
            </View>
            <View style={{ flex: 1, marginLeft: 11 }}>
              <Text style={{ color: '#FFF8E8', fontSize: 13, fontWeight: '900' }}>Share your referral code</Text>
              <Text style={{ marginTop: 3, color: '#AFC7BB', fontSize: 10, lineHeight: 14 }}>
                Earn 100 coins when a friend confirms their account; they get 50 too.
              </Text>
            </View>
          </View>
          <View style={{ marginTop: 13, flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(244,199,107,0.2)', backgroundColor: 'rgba(0,0,0,0.14)', padding: 11 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#AFC7BB', fontSize: 9, fontWeight: '800', letterSpacing: 1 }}>YOUR REFERRAL CODE</Text>
              <Text selectable style={{ marginTop: 4, color: GameTheme.gold, fontSize: 19, fontWeight: '900', letterSpacing: 2 }}>
                {referralSummary?.code ?? (referralError ? 'Unavailable' : 'Loading...')}
              </Text>
            </View>
            <Pressable
              onPress={() => void copyReferralCode()}
              disabled={!referralSummary}
              accessibilityRole="button"
              accessibilityLabel="Copy referral code"
              style={{ minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: 'rgba(244,199,107,0.16)', paddingHorizontal: 10, opacity: referralSummary ? 1 : 0.5 }}
            >
              <Copy size={14} color={GameTheme.gold} />
              <Text style={{ marginLeft: 5, color: GameTheme.gold, fontSize: 10, fontWeight: '900' }}>Copy</Text>
            </Pressable>
            <Pressable
              onPress={() => void shareReferralCode()}
              disabled={!referralSummary}
              accessibilityRole="button"
              accessibilityLabel="Share referral code"
              style={{ minHeight: 38, marginLeft: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: GameTheme.gold, paddingHorizontal: 10, opacity: referralSummary ? 1 : 0.5 }}
            >
              <Share2 size={14} color="#173A2D" />
              <Text style={{ marginLeft: 5, color: '#173A2D', fontSize: 10, fontWeight: '900' }}>Share</Text>
            </Pressable>
          </View>
          {referralError ? (
            <Text style={{ marginTop: 7, color: '#FFB3A7', fontSize: 10 }}>
              Referral details could not be loaded.
            </Text>
          ) : null}
          <View style={{ marginTop: 11, flexDirection: 'row' }}>
            <View style={{ flex: 1, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', padding: 10 }}>
              <Text style={{ color: '#AFC7BB', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 }}>TOTAL INVITES</Text>
              <Text style={{ marginTop: 3, color: '#FFF8E8', fontSize: 17, fontWeight: '900' }}>{referralSummary?.totalInvites ?? '—'}</Text>
            </View>
            <View style={{ width: 8 }} />
            <View style={{ flex: 1, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.05)', padding: 10 }}>
              <Text style={{ color: '#AFC7BB', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 }}>SUCCESSFUL</Text>
              <Text style={{ marginTop: 3, color: '#FFF8E8', fontSize: 17, fontWeight: '900' }}>{referralSummary?.successfulReferrals ?? '—'}</Text>
            </View>
          </View>
        </LinearGradient>

        <SectionHeading title="Game History" trailing={`${profileData.matches.length} MATCHES`} />
        <Panel style={{ backgroundColor: '#E8DFC8', borderColor: '#D2BE8D' }}>
          {displayedMatches.length ? displayedMatches.map((match, index) => (
            <View key={match.id} style={{ minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }}>
              <View style={{ width: 37, height: 37, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: match.mode.toLowerCase() === 'online' ? 'rgba(53,108,125,0.12)' : 'rgba(139,104,40,0.12)' }}>
                {match.mode.toLowerCase() === 'ai'
                  ? <Bot size={17} color="#8B6828" />
                  : <UsersRound size={17} color="#356C7D" />}
              </View>
              <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                <Text style={{ color: '#20382F', fontSize: 12, fontWeight: '900' }}>
                  {match.mode.toLowerCase() === 'ai' ? 'Play vs AI' : match.mode.toLowerCase() === 'online' ? 'Online Multiplayer' : 'Play with Friends'}
                </Text>
                <Text style={{ marginTop: 3, color: '#68766B', fontSize: 10 }}>
                  {formatDate(match.completedAt)}{match.playerCount ? ` · ${match.playerCount} players` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: match.rank === 1 ? '#8A682A' : '#40584A', fontSize: 11, fontWeight: '900' }}>
                  {rankLabel(match.rank)}
                </Text>
                <Text style={{ marginTop: 3, color: '#78857A', fontSize: 9 }}>Final result</Text>
              </View>
            </View>
          )) : (
            <View style={{ padding: 16 }}>
              <Text style={{ color: '#68766B', fontSize: 12 }}>
                {historyError ? 'Game history could not be loaded.' : 'Completed matches will appear here.'}
              </Text>
            </View>
          )}
          {profileData.matches.length > 4 ? (
            <Pressable
              onPress={() => setHistoryExpanded((expanded) => !expanded)}
              accessibilityRole="button"
              style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: 'rgba(24,55,45,0.12)' }}
            >
              <Text style={{ color: '#765922', fontSize: 11, fontWeight: '900' }}>{historyExpanded ? 'Show less' : 'View all matches'}</Text>
              {historyExpanded ? <ChevronUp size={14} color="#765922" style={{ marginLeft: 5 }} /> : <ChevronDown size={14} color="#765922" style={{ marginLeft: 5 }} />}
            </Pressable>
          ) : null}
        </Panel>

        <SectionHeading title="Settings" />
        <Panel style={{ backgroundColor: '#E8DFC8', borderColor: '#D2BE8D' }}>
          <View style={{ minHeight: 61, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}>
            <View style={{ width: 35, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(244,199,107,0.1)' }}>
              <Palette size={17} color="#8B6828" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: '#20382F', fontSize: 12, fontWeight: '800' }}>Appearance</Text>
              <Text style={{ marginTop: 2, color: '#68766B', fontSize: 10 }}>Classic forest &amp; gold theme</Text>
            </View>
            <Settings2 size={15} color="#69776D" />
          </View>
          <View style={{ height: 1, marginLeft: 59, backgroundColor: 'rgba(24,55,45,0.12)' }} />
          <Pressable
            onPress={() => setAccountExpanded((expanded) => !expanded)}
            accessibilityRole="button"
            accessibilityState={{ expanded: accountExpanded }}
            style={{ minHeight: 61, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}
          >
            <View style={{ width: 35, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(244,199,107,0.1)' }}>
              <ShieldCheck size={17} color="#8B6828" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: '#20382F', fontSize: 12, fontWeight: '800' }}>Account details</Text>
              <Text style={{ marginTop: 2, color: '#68766B', fontSize: 10 }}>Email, sign-in method and player ID</Text>
            </View>
            {accountExpanded ? <ChevronUp size={17} color="#69776D" /> : <ChevronDown size={17} color="#69776D" />}
          </Pressable>
          {accountExpanded ? (
            <View style={{ marginHorizontal: 14, marginBottom: 12, borderRadius: 14, backgroundColor: '#F3ECD9', padding: 12 }}>
              <DetailLine icon={<Mail size={13} color="#8B6828" />} label="Email" value={email} />
              <DetailLine icon={<UserRound size={13} color="#8B6828" />} label="Sign-in method" value={authProvider} />
              <DetailLine icon={<CalendarDays size={13} color="#8B6828" />} label="Member since" value={memberSince} />
            </View>
          ) : null}
        </Panel>

        {historyError || walletError || referralError ? (
          <Pressable onPress={() => void loadProfileData()} accessibilityRole="button" style={{ marginTop: 12, alignSelf: 'center', padding: 8 }}>
            <Text style={{ color: '#FFB3A7', fontSize: 11, fontWeight: '800' }}>Could not load all profile records · Tap to retry</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={handleSignOut}
          disabled={isSigningOut}
          accessibilityRole="button"
          accessibilityLabel="log out"
          style={{ height: 52, marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(244,199,107,0.35)', backgroundColor: '#1C2824', opacity: isSigningOut ? 0.65 : 1 }}
        >
          {isSigningOut ? <ActivityIndicator size="small" color={GameTheme.gold} /> : <LogOut size={17} color={GameTheme.gold} />}
          <Text style={{ marginLeft: 9, color: '#FFF8E8', fontSize: 13, fontWeight: '800' }}>
            {isSigningOut ? 'loging out…' : 'log out'}
          </Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function RewardLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={{ minHeight: 25, flexDirection: 'row', alignItems: 'center' }}>
      {icon}
      <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, marginLeft: 7, color: '#56695E', fontSize: 9 }}>{label}</Text>
      <Text numberOfLines={1} style={{ marginLeft: 5, color: '#286044', fontSize: 9, fontWeight: '900' }}>{value}</Text>
    </View>
  );
}

function StatTile({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <View style={{ flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(24,55,45,0.12)', backgroundColor: 'rgba(255,255,255,0.34)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {icon}
        <Text style={{ marginLeft: 5, color: '#20382F', fontSize: 19, fontWeight: '900' }}>{value}</Text>
      </View>
      <Text style={{ marginTop: 5, color: '#69776D', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 }}>{label}</Text>
    </View>
  );
}

function DetailLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={{ minHeight: 31, flexDirection: 'row', alignItems: 'center' }}>
      {icon}
      <Text style={{ width: 88, marginLeft: 8, color: '#69776D', fontSize: 10 }}>{label}</Text>
      <Text numberOfLines={1} style={{ flex: 1, color: '#20382F', fontSize: 10, fontWeight: '700' }}>{value}</Text>
    </View>
  );
}

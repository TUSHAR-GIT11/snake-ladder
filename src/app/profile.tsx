import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Modal, Share, ScrollView, StatusBar, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import {
  ArrowDownLeft,
  BadgeCheck,
  Bot,
  CalendarDays,
  Check,
  ChevronDown,
  Copy,
  Coins,
  Crown,
  Gamepad2,
  Gift,
  Globe2,
  LogIn,
  Pencil,
  Settings2,
  Share2,
  Sparkles,
  Trophy,
  UsersRound,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton } from '@/components/ui/back-button';
import { HomeBackground } from '@/components/home/home-background';
import { GameTheme } from '@/constants/game-theme';
import { useAuth } from '@/contexts/auth-context';
import { useCoinWallet } from '@/contexts/coin-wallet-context';
import { supabase } from '@/lib/supabase';
import { fetchReferralSummary, type ReferralSummary } from '@/services/referrals';
import { fetchMatchHistory, type MatchRecord } from '@/services/game-history';
import { fetchWalletHistory, type WalletActivity } from '@/services/wallet-history';

const defaultAvatarImage = require('../../assets/images/avatar1.jpg');
const secondAvatarImage = require('../../assets/images/avatar2.webp');

type AvatarSelection = 'avatar1' | 'avatar2' | 'initials';

function getAvatarSelection(value: unknown): AvatarSelection {
  return value === 'avatar2' || value === 'initials' || value === 'avatar1' ? value : 'avatar1';
}

type ProfileData = {
  walletActivity: WalletActivity[];
  matches: MatchRecord[];
};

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
      <Text style={{ color: '#A96832', fontSize: 11, fontWeight: '900', letterSpacing: 1.7 }}>
        {title.toUpperCase()}
      </Text>
      <View style={{ flex: 1, height: 1, marginLeft: 12, backgroundColor: 'rgba(169,104,50,0.18)' }} />
      {trailing ? <Text style={{ marginLeft: 10, color: '#8D8579', fontSize: 10, fontWeight: '700' }}>{trailing}</Text> : null}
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
        borderColor: '#D8C3A5',
        backgroundColor: '#FFFFFF',
      },
      style,
    ]}>
      {children}
    </View>
  );
}

export default function ProfileScreen() {
  const router = useRouter();
  const { user, isGuest } = useAuth();
  const userId = user?.id;
  const { balance } = useCoinWallet();
  const [isLoading, setIsLoading] = useState(true);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);
  const [referralError, setReferralError] = useState<string | null>(null);
  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [profileData, setProfileData] = useState<ProfileData>({ walletActivity: [], matches: [] });
  const [avatarModalVisible, setAvatarModalVisible] = useState(false);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [avatarOverride, setAvatarOverride] = useState<{
    userId: string | null;
    avatarId: AvatarSelection;
  } | null>(null);

  const metadataName: unknown = user?.user_metadata.full_name;
  const displayName = typeof metadataName === 'string' && metadataName.trim()
    ? metadataName.trim()
    : user?.email?.split('@')[0] || 'Player';
  const email = user?.email || 'Email unavailable';
  const currentUserId = user?.id ?? null;
  const selectedAvatar = avatarOverride?.userId === currentUserId
    ? avatarOverride.avatarId
    : getAvatarSelection(user?.user_metadata.avatar_selection);
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'P';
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

      let transactions: WalletActivity[] = [];
      try {
        transactions = (await fetchWalletHistory(authenticatedUserId)).slice(0, 4);
      } catch (error) {
        console.error('[profile] Could not load wallet activity', error);
        setWalletError(error instanceof Error ? error.message : 'Could not load wallet activity.');
      }

      const matches = await fetchMatchHistory();

      const walletActivity = transactions;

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
  const displayedMatches = profileData.matches.slice(0, 4);
  const selectAvatar = async (nextAvatar: AvatarSelection) => {
    if (isSavingAvatar || nextAvatar === selectedAvatar) {
      setAvatarModalVisible(false);
      return;
    }

    const previousAvatar = selectedAvatar;
    setAvatarOverride({ userId: currentUserId, avatarId: nextAvatar });
    setAvatarModalVisible(false);
    if (!user) return;

    setIsSavingAvatar(true);
    try {
      const { error } = await supabase.auth.updateUser({
        data: { ...user.user_metadata, avatar_selection: nextAvatar },
      });
      if (error) throw error;
    } catch (error) {
      setAvatarOverride({ userId: currentUserId, avatarId: previousAvatar });
      Alert.alert(
        'Could not save avatar',
        error instanceof Error ? error.message : 'Please try again.',
      );
    } finally {
      setIsSavingAvatar(false);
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
    <SafeAreaView style={{ flex: 1, backgroundColor: '#FDF6ED' }} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <ScrollView
        contentContainerStyle={{ width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ marginBottom: 21, flexDirection: 'row', alignItems: 'center' }}>
          <BackButton onPress={() => router.replace('/home')} />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={{ marginTop: 3, color: '#241B14', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 }}>
              Profile
            </Text>
          </View>
        </View>

        <LinearGradient
          colors={['#FFFFFF', '#FFFDFC']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            overflow: 'hidden',
            borderRadius: 26,
            borderWidth: 1,
            borderColor: '#D8C3A5',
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
            <Pressable
              onPress={() => setAvatarModalVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Choose profile avatar"
              style={{ width: 82, height: 82, alignItems: 'center', justifyContent: 'center', borderRadius: 44, borderWidth: 2, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF' }}
            >
              {selectedAvatar === 'initials' ? (
                <View style={{ width: 72, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 36, backgroundColor: '#FDF6ED' }}>
                  <Text style={{ color: '#A96832', fontSize: 27, fontWeight: '900' }}>{initials}</Text>
                </View>
              ) : (
                <Image
                  source={selectedAvatar === 'avatar2' ? secondAvatarImage : defaultAvatarImage}
                  resizeMode="cover"
                  style={{ width: 72, height: 72, borderRadius: 36 }}
                  accessibilityLabel={`${displayName}'s profile picture`}
                />
              )}
              <View style={{ position: 'absolute', right: -1, bottom: 1, width: 25, height: 25, alignItems: 'center', justifyContent: 'center', borderRadius: 13, borderWidth: 2, borderColor: '#FFFFFF', backgroundColor: '#A96832' }}>
                <Pencil size={12} color="#FFFFFF" strokeWidth={2.2} />
              </View>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0, marginLeft: 15 }}>
              <Text numberOfLines={1} style={{ color: '#241B14', fontSize: 23, fontWeight: '900', letterSpacing: -0.4 }}>
                {displayName}
              </Text>
              <Text numberOfLines={1} style={{ marginTop: 4, color: '#241B14', fontSize: 12 }}>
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
            <Text style={{ marginLeft: 7, color: '#241B14', fontSize: 11 }}>Playing since {memberSince}</Text>
            <View style={{ flex: 1 }} />
            <Sparkles size={13} color="#7B5E27" />
            <Text style={{ marginLeft: 5, color: '#70551F', fontSize: 9, fontWeight: '900', letterSpacing: 1 }}>
              PLAYER
            </Text>
          </View>
        </LinearGradient>

        <SectionHeading title="My Wallet"  />
        <LinearGradient
          colors={['#FFFFFF', '#FFFDFC']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ overflow: 'hidden', borderRadius: 21, borderWidth: 1, borderColor: '#D8C3A5', padding: 17 }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: 'rgba(123,94,39,0.24)', backgroundColor: 'rgba(123,94,39,0.1)' }}>
              <Coins size={24} color="#8B6828" />
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ color: '#241B14', fontSize: 10, fontWeight: '900', letterSpacing: 1.1 }}>AVAILABLE BALANCE</Text>
              <Text accessibilityLiveRegion="polite" style={{ marginTop: 3, color: '#241B14', fontSize: 27, fontWeight: '900' }}>
                {balance === null ? '—' : balance.toLocaleString()}
                <Text style={{ color: '#896923', fontSize: 13 }}> coins</Text>
              </Text>
            </View>
          </View>

          <View style={{ marginTop: 16, borderTopWidth: 1, borderTopColor: 'rgba(24,55,45,0.14)', paddingTop: 13 }}>
            <View style={{ marginBottom: 9, flexDirection: 'row', alignItems: 'center' }}>
              <Sparkles size={13} color="#8B6828" />
              <Text style={{ marginLeft: 7, color: '#241B14', fontSize: 12, fontWeight: '800' }}>How coins are earned</Text>
            </View>
            <RewardLine icon={<Bot size={14} color="#31724C" />} label="Win against AI" value="+150" />
            <RewardLine icon={<Globe2 size={14} color="#356C7D" />} label="Online · 2 players (1st / 2nd)" value="200 / 50" />
            <RewardLine icon={<UsersRound size={14} color="#356C7D" />} label="Online · 3 players (1st–3rd)" value="200 / 100 / 25" />
            <RewardLine icon={<Trophy size={14} color="#8B6828" />} label="Online · 4 players (1st–4th)" value="200 / 100 / 50 / 25" />
          </View>
        </LinearGradient>

        <View style={{ marginTop: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: '#241B14', fontSize: 13, fontWeight: '800' }}>Recent wallet activity</Text>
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
                  <Text numberOfLines={1} style={{ color: '#241B14', fontSize: 12, fontWeight: '800' }}>{formatReason(item.reason)}</Text>
                  <Text style={{ marginTop: 2, color: '#241B14', fontSize: 10 }}>{formatDate(item.createdAt)}</Text>
                </View>
                <Text style={{ color: earned ? '#241B14' : '#FFAD99', fontSize: 13, fontWeight: '900' }}>
                  {earned ? '+' : '-'}{item.amount.toLocaleString()}
                </Text>
              </View>
            );
          }) : (
            <View style={{ padding: 16 }}>
              <Text style={{ color: '#241B14', fontSize: 12 }}>
                {walletError ? 'Wallet activity could not be loaded.' : 'Your coin activity will appear here.'}
              </Text>
            </View>
          )}
          {profileData.walletActivity.length ? (
            <Pressable
              onPress={() => router.push('/wallet-activity')}
              accessibilityRole="button"
              accessibilityLabel="View all wallet activity"
              style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: 'rgba(24,55,45,0.12)' }}
            >
              <Text style={{ color: '#765922', fontSize: 11, fontWeight: '900' }}>View all wallet activity</Text>
              <ChevronDown size={14} color="#765922" style={{ marginLeft: 5, transform: [{ rotate: '-90deg' }] }} />
            </Pressable>
          ) : null}
        </Panel>

        <SectionHeading title="Career Record" />
        <Panel style={{ padding: 14, backgroundColor: '#FFFFFF', borderColor: '#D8C3A5' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <StatTile label="MATCHES" value={totalMatches} icon={<Gamepad2 size={15} color="#356C7D" />} />
            <View style={{ width: 6 }} />
            <StatTile label="WINS" value={wins} icon={<Crown size={15} color="#8B6828" />} />
            <View style={{ width: 6 }} />
            <StatTile label="LOSSES" value={losses} icon={<ArrowDownLeft size={15} color="#E74C3C" />} />
          </View>
        </Panel>

        <SectionHeading title="Invite a Friend" />
        {isGuest || !user ? (
          <LinearGradient
            colors={['#FFFFFF', '#FFFDFC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, borderWidth: 1, borderColor: '#D8C3A5', padding: 16 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(244,199,107,0.14)' }}>
                <Share2 size={20} color={GameTheme.gold} />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={{ color: '#241B14', fontSize: 14, fontWeight: '900' }}>Invite friends with an account</Text>
                <Text style={{ marginTop: 4, color: '#806F60', fontSize: 11, lineHeight: 16 }}>
                  Sign in to get your referral code and earn rewards together.
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => router.push('/login')}
              accessibilityRole="button"
              accessibilityLabel="Sign in to invite friends"
              className="mt-4 h-[44px] flex-row items-center justify-center rounded-[13px] bg-[#A96832]"
            >
              <LogIn size={16} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={{ marginLeft: 8, color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>Sign in to invite friends</Text>
            </Pressable>
          </LinearGradient>
        ) : (
          <LinearGradient
            colors={['#FFFFFF', '#FFFDFC']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ borderRadius: 20, borderWidth: 1, borderColor: '#D8C3A5', padding: 15 }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <View style={{ width: 42, height: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: 'rgba(244,199,107,0.12)' }}>
                <Share2 size={20} color={GameTheme.gold} />
              </View>
              <View style={{ flex: 1, marginLeft: 11 }}>
                <Text style={{ color: '#241B14', fontSize: 13, fontWeight: '900' }}>Share your referral code</Text>
                <Text style={{ marginTop: 3, color: '#241B14', fontSize: 10, lineHeight: 14 }}>
                  Earn 100 coins when a friend confirms their account; they get 50 too.
                </Text>
              </View>
            </View>
            <View style={{ marginTop: 13, flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(123,94,39,0.14)', backgroundColor: 'rgba(255,249,233,0.65)', padding: 11 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#241B14', fontSize: 9, fontWeight: '800', letterSpacing: 1 }}>YOUR REFERRAL CODE</Text>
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
                <Share2 size={14} color="#241B14" />
                <Text style={{ marginLeft: 5, color: '#241B14', fontSize: 10, fontWeight: '900' }}>Share</Text>
              </Pressable>
            </View>
            {referralError ? (
              <Text style={{ marginTop: 7, color: '#FFB3A7', fontSize: 10 }}>
                Referral details could not be loaded.
              </Text>
            ) : null}
            <View style={{ marginTop: 11, flexDirection: 'row' }}>
              <View style={{ flex: 1, borderRadius: 12, backgroundColor: 'rgba(255,249,233,0.65)', padding: 10 }}>
                <Text style={{ color: '#241B14', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 }}>TOTAL INVITES</Text>
                <Text style={{ marginTop: 3, color: '#241B14', fontSize: 17, fontWeight: '900' }}>{referralSummary?.totalInvites ?? '—'}</Text>
              </View>
              <View style={{ width: 8 }} />
              <View style={{ flex: 1, borderRadius: 12, backgroundColor: 'rgba(255,249,233,0.65)', padding: 10 }}>
                <Text style={{ color: '#241B14', fontSize: 9, fontWeight: '800', letterSpacing: 0.7 }}>SUCCESSFUL</Text>
                <Text style={{ marginTop: 3, color: '#241B14', fontSize: 17, fontWeight: '900' }}>{referralSummary?.successfulReferrals ?? '—'}</Text>
              </View>
            </View>
          </LinearGradient>
        )}

        <SectionHeading title="Game History" trailing={`${profileData.matches.length} MATCHES`} />
        <Panel style={{ backgroundColor: '#FFFFFF', borderColor: '#D8C3A5' }}>
          {displayedMatches.length ? displayedMatches.map((match, index) => (
            <View key={match.id} style={{ minHeight: 66, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 13 }}>
              <View style={{ width: 37, height: 37, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: match.mode.toLowerCase() === 'online' ? 'rgba(53,108,125,0.12)' : 'rgba(139,104,40,0.12)' }}>
                {match.mode.toLowerCase() === 'ai'
                  ? <Bot size={17} color="#8B6828" />
                  : <UsersRound size={17} color="#356C7D" />}
              </View>
              <View style={{ flex: 1, minWidth: 0, marginLeft: 10 }}>
                <Text style={{ color: '#241B14', fontSize: 12, fontWeight: '900' }}>
                  {match.mode.toLowerCase() === 'ai' ? 'Play vs AI' : match.mode.toLowerCase() === 'online' ? 'Online Multiplayer' : 'Play with Friends'}
                </Text>
                <Text style={{ marginTop: 3, color: '#241B14', fontSize: 10 }}>
                  {formatDate(match.completedAt)}{match.playerCount ? ` · ${match.playerCount} players` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ color: '#241B14', fontSize: 11, fontWeight: '900' }}>
                  {rankLabel(match.rank)}
                </Text>
                <Text style={{ marginTop: 3, color: '#241B14', fontSize: 9 }}>Final result</Text>
              </View>
            </View>
          )) : (
            <View style={{ padding: 16 }}>
              <Text style={{ color: '#241B14', fontSize: 12 }}>
                {historyError ? 'Game history could not be loaded.' : 'Completed matches will appear here.'}
              </Text>
            </View>
          )}
          {profileData.matches.length > 4 ? (
            <Pressable
              onPress={() => router.push('/history')}
              accessibilityRole="button"
              style={{ minHeight: 42, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderTopWidth: 1, borderTopColor: 'rgba(24,55,45,0.12)' }}
            >
              <Text style={{ color: '#765922', fontSize: 11, fontWeight: '900' }}>View all matches</Text>
              <ChevronDown size={14} color="#765922" style={{ marginLeft: 5, transform: [{ rotate: '-90deg' }] }} />
            </Pressable>
          ) : null}
        </Panel>

        <SectionHeading title="Settings" />
        <Panel style={{ backgroundColor: '#FFFFFF', borderColor: '#D8C3A5' }}>
          <Pressable
            onPress={() => router.push('/settings')}
            accessibilityRole="button"
            accessibilityLabel="Open settings"
            style={{ minHeight: 64, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }}
          >
            <View style={{ width: 35, height: 35, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: 'rgba(244,199,107,0.1)' }}>
              <Settings2 size={17} color="#8B6828" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={{ color: '#241B14', fontSize: 12, fontWeight: '800' }}>App settings</Text>
              <Text style={{ marginTop: 2, color: '#241B14', fontSize: 10 }}>Vibration, sound and game preferences</Text>
            </View>
            <ChevronDown size={16} color="#69776D" style={{ transform: [{ rotate: '-90deg' }] }} />
          </Pressable>
        </Panel>

        {historyError || walletError || referralError ? (
          <Pressable onPress={() => void loadProfileData()} accessibilityRole="button" style={{ marginTop: 12, alignSelf: 'center', padding: 8 }}>
            <Text style={{ color: '#FFB3A7', fontSize: 11, fontWeight: '800' }}>Could not load all profile records · Tap to retry</Text>
          </Pressable>
        ) : null}


      </ScrollView>
      <Modal
        visible={avatarModalVisible}
        animationType="fade"
        transparent
        presentationStyle="overFullScreen"
        statusBarTranslucent
        onRequestClose={() => setAvatarModalVisible(false)}
      >
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, backgroundColor: 'rgba(36,27,20,0.48)' }}>
          <Pressable
            onPress={() => setAvatarModalVisible(false)}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            accessibilityRole="button"
            accessibilityLabel="Close avatar selection"
          />
          <View style={{ width: '100%', maxWidth: 420, borderRadius: 26, borderWidth: 1, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF', padding: 20, shadowColor: '#A96832', shadowOpacity: 0.2, shadowRadius: 20, shadowOffset: { width: 0, height: 8 }, elevation: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: '#241B14', fontSize: 19, fontWeight: '900' }}>Choose your avatar</Text>
                <Text style={{ marginTop: 3, color: '#8D8579', fontSize: 12 }}>Pick a look for your profile</Text>
              </View>
              <Pressable
                onPress={() => setAvatarModalVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#FDF6ED' }}
              >
                <X size={19} color="#A96832" />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              {(['avatar1', 'avatar2', 'initials'] as const).map((avatarId) => {
                const isSelected = selectedAvatar === avatarId;
                const label = avatarId === 'avatar1' ? 'Classic' : avatarId === 'avatar2' ? 'Explorer' : 'Initials';
                return (
                  <Pressable
                    key={avatarId}
                    onPress={() => void selectAvatar(avatarId)}
                    disabled={isSavingAvatar}
                    accessibilityRole="button"
                    accessibilityLabel={`${label} avatar${isSelected ? ', selected' : ''}`}
                    accessibilityState={{ selected: isSelected, disabled: isSavingAvatar }}
                    style={{ flex: 1, minWidth: 0, alignItems: 'center', paddingVertical: 12, borderRadius: 17, borderWidth: 2, borderColor: isSelected ? '#A96832' : '#E7D7C3', backgroundColor: isSelected ? '#FDF6ED' : '#FFFFFF', opacity: isSavingAvatar ? 0.65 : 1 }}
                  >
                    <View style={{ width: 66, height: 66, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderRadius: 33, borderWidth: 1, borderColor: isSelected ? '#A96832' : '#D8C3A5', backgroundColor: '#FDF6ED' }}>
                      {avatarId === 'initials' ? (
                        <Text style={{ color: '#A96832', fontSize: 24, fontWeight: '900' }}>{initials}</Text>
                      ) : (
                        <Image
                          source={avatarId === 'avatar2' ? secondAvatarImage : defaultAvatarImage}
                          resizeMode="cover"
                          style={{ width: 66, height: 66, borderRadius: 33 }}
                          accessibilityLabel={`${label} avatar preview`}
                        />
                      )}
                    </View>
                    <Text numberOfLines={1} style={{ marginTop: 8, color: '#241B14', fontSize: 11, fontWeight: '800' }}>{label}</Text>
                    {isSelected ? (
                      <View style={{ position: 'absolute', top: 6, right: 6, width: 21, height: 21, alignItems: 'center', justifyContent: 'center', borderRadius: 11, backgroundColor: '#A96832' }}>
                        <Check size={13} color="#FFFFFF" strokeWidth={3} />
                      </View>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
            {isSavingAvatar ? (
              <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                <ActivityIndicator size="small" color="#A96832" />
                <Text style={{ marginLeft: 8, color: '#8D8579', fontSize: 12 }}>Saving avatar…</Text>
              </View>
            ) : null}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function RewardLine({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <View style={{ minHeight: 25, flexDirection: 'row', alignItems: 'center' }}>
      {icon}
      <Text numberOfLines={1} style={{ flex: 1, minWidth: 0, marginLeft: 7, color: '#241B14', fontSize: 9 }}>{label}</Text>
      <Text numberOfLines={1} style={{ marginLeft: 5, color: '#241B14', fontSize: 9, fontWeight: '900' }}>{value}</Text>
    </View>
  );
}

function StatTile({ label, value, icon }: { label: string; value: number; icon: React.ReactNode }) {
  return (
    <View style={{ flex: 1, minHeight: 76, alignItems: 'center', justifyContent: 'center', borderRadius: 15, borderWidth: 1, borderColor: 'rgba(24,55,45,0.12)', backgroundColor: 'rgba(255,255,255,0.34)' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {icon}
        <Text style={{ marginLeft: 5, color: '#241B14', fontSize: 19, fontWeight: '900' }}>{value}</Text>
      </View>
      <Text style={{ marginTop: 5, color: '#241B14', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 }}>{label}</Text>
    </View>
  );
}

import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, Share, StatusBar, Switch, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import {
  ChevronRight,
  Gamepad2,
  LogOut,
  Share2,
  Smartphone,
  Trash2,
  UserRound,
  Volume2,
  X,
  ShieldCheck,
} from 'lucide-react-native';
import { BackButton } from '@/components/ui/back-button';
import { HomeBackground } from '@/components/home/home-background';
import { loadVibrationPreference, setVibrationPreference, triggerHaptic } from '@/lib/haptics';
import { loadSoundPreference, setSoundPreference } from '@/lib/dice-sound';
import { useAuth } from '@/contexts/auth-context';
import { fetchReferralSummary, type ReferralSummary } from '@/services/referrals';
import { supabase } from '@/lib/supabase';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, isGuest, loading: authLoading, signOut } = useAuth();
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [referralSummary, setReferralSummary] = useState<ReferralSummary | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [accountDataVisible, setAccountDataVisible] = useState(false);
  const [deleteChoiceVisible, setDeleteChoiceVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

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

  useEffect(() => {
    const loadPreferences = async () => {
      try {
        const [savedVibration, savedSound] = await Promise.all([
          loadVibrationPreference(),
          loadSoundPreference(),
        ]);
        setVibrationEnabled(savedVibration);
        setSoundEnabled(savedSound);
      } catch (error) {
        console.error('[settings] Could not load preferences', error);
      }
    };
    void loadPreferences();
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user || isGuest) return;

    let active = true;
    void fetchReferralSummary()
      .then((summary) => {
        if (active) setReferralSummary(summary);
      })
      .catch((error: unknown) => {
        console.error('[settings] Could not load referral details', error);
        if (active) setReferralSummary(null);
      });
    return () => {
      active = false;
    };
  }, [authLoading, isGuest, user]);

  const toggleVibration = async (enabled: boolean) => {
    setVibrationEnabled(enabled);
    await setVibrationPreference(enabled);
    if (enabled) void triggerHaptic();
  };

  const toggleSound = async (enabled: boolean) => {
    setSoundEnabled(enabled);
    await setSoundPreference(enabled);
  };

  const deleteAccount = async () => {
    if (!user || isGuest || isDeletingAccount) return;
    setIsDeletingAccount(true);
    setDeleteError(null);
    try {
      const { data, error } = await supabase.functions.invoke('delete-account', {
        method: 'POST',
      });
      if (error) {
        throw new Error(error.message || 'Could not delete your account.');
      }
      if (!data || typeof data !== 'object' || !('success' in data) || data.success !== true) {
        throw new Error('The server could not confirm account deletion.');
      }

      setDeleteConfirmVisible(false);
      await signOut();
      router.replace('/login');
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Could not delete your account.');
    } finally {
      setIsDeletingAccount(false);
    }
  };

  const shareApp = async () => {
    if (!user || isGuest) {
      Alert.alert(
        'Sign in required',
        'Create or sign in to an account to share your referral code.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Sign in', onPress: () => router.replace('/login') },
        ],
      );
      return;
    }

    let summary = referralSummary;
    if (!summary) {
      try {
        summary = await fetchReferralSummary();
        setReferralSummary(summary);
      } catch (error) {
        Alert.alert(
          'Could not load referral code',
          error instanceof Error ? error.message : 'Please try again.',
        );
        return;
      }
    }

    try {
      await Share.share({
        title: 'Join me for Snake & Ladder',
        message: `Join me for Snake & Ladder! Use my referral code ${summary.code} when you sign up.`,
      });
    } catch (error) {
      Alert.alert(
        'Could not share',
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
        <View style={{ marginBottom: 24, flexDirection: 'row', alignItems: 'center' }}>
          <BackButton onPress={() => router.replace('/profile')} />
          <Text style={{ flex: 1, marginLeft: 14, color: '#20382F', fontSize: 24, fontWeight: '900', letterSpacing: -0.5 }}>
            Settings
          </Text>
        </View>

        <View style={{ marginBottom: 12, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: '#A96832', fontSize: 11, fontWeight: '900', letterSpacing: 1.7 }}>
            PREFERENCES
          </Text>
          <View style={{ flex: 1, height: 1, marginLeft: 12, backgroundColor: '#E7D7C3' }} />
        </View>

        <View style={cardStyle}>
          <View style={{ minHeight: 82, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }}>
            <LinearGradient colors={['#C98A43', '#8C5535']} style={iconStyle}>
              <Smartphone size={21} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, marginHorizontal: 11 }}>
              <Text style={{ color: '#241B14', fontSize: 15, fontWeight: '800' }}>Vibration</Text>
              <Text style={{ marginTop: 3, color: '#8D8579', fontSize: 11 }}>Haptic feedback while playing</Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={(enabled) => void toggleVibration(enabled)}
              trackColor={{ false: '#AEB7AF', true: '#B18A3B' }}
              thumbColor="#FFF8E8"
              accessibilityLabel="Vibration"
            />
          </View>

        </View>

        

        <View style={[cardStyle, { marginTop: 10 }]}>
          <View style={{ minHeight: 82, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12 }}>
            <LinearGradient colors={['#C89A6A', '#A96832']} style={iconStyle}>
              <Volume2 size={21} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, marginHorizontal: 11 }}>
              <Text style={{ color: '#241B14', fontSize: 15, fontWeight: '800' }}>Sound</Text>
              <Text style={{ marginTop: 3, color: '#8D8579', fontSize: 11 }}>Game sounds and effects</Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={(enabled) => void toggleSound(enabled)}
              trackColor={{ false: '#AEB7AF', true: '#B18A3B' }}
              thumbColor="#FFF8E8"
              accessibilityLabel="Sound"
            />
          </View>
        </View>

        <View style={{ marginTop: 24, marginBottom: 12, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: '#A96832', fontSize: 11, fontWeight: '900', letterSpacing: 1.7 }}>
            GAME &amp; ACCOUNT
          </Text>
          <View style={{ flex: 1, height: 1, marginLeft: 12, backgroundColor: '#E7D7C3' }} />
        </View>

        <View style={cardStyle}>
          <Pressable
            onPress={() => void shareApp()}
            accessibilityRole="button"
            accessibilityLabel="Share your Snake and Ladder referral code"
            style={rowStyle}
          >
            <LinearGradient colors={['#C98A43', '#A96832', '#8C5535']} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={iconStyle}><Share2 size={21} color="#FFFFFF" /></LinearGradient>
            <Text style={rowTextStyle}>
              Share your referral code
            </Text>
            <View style={chevronStyle}><ChevronRight size={17} color="#A96832" /></View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/history')}
            accessibilityRole="button"
            style={rowStyle}
          >
            <LinearGradient colors={['#C98A43', '#8C5535']} style={iconStyle}><UserRound size={21} color="#FFFFFF" /></LinearGradient>
            <Text style={rowTextStyle}>
              My Profile
            </Text>
            <View style={chevronStyle}><ChevronRight size={17} color="#A96832" /></View>
          </Pressable>

          <Pressable
            onPress={() => router.push('/history')}
            accessibilityRole="button"
            style={rowStyle}
          >
            <LinearGradient colors={['#C89A6A', '#A96832']} style={iconStyle}><Gamepad2 size={21} color="#FFFFFF" /></LinearGradient>
            <Text style={rowTextStyle}>
              Game History
            </Text>
            <View style={chevronStyle}><ChevronRight size={17} color="#A96832" /></View>
          </Pressable>
        </View>

        <View style={{ marginTop: 24, marginBottom: 12, flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ color: '#A96832', fontSize: 11, fontWeight: '900', letterSpacing: 1.7 }}>
            ACCOUNT &amp; DATA
          </Text>
          <View style={{ flex: 1, height: 1, marginLeft: 12, backgroundColor: '#E7D7C3' }} />
        </View>

        <View style={cardStyle}>
          <Pressable
            onPress={() => setAccountDataVisible(true)}
            accessibilityRole="button"
            accessibilityLabel="Account and data"
            style={rowStyle}
          >
            <LinearGradient colors={['#C98A43', '#A96832', '#8C5535']} locations={[0, 0.62, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={iconStyle}>
              <Trash2 size={20} color="#FFFFFF" />
            </LinearGradient>
            <View style={{ flex: 1, marginHorizontal: 11 }}>
              <Text style={{ color: '#241B14', fontSize: 15, fontWeight: '800' }}>Account &amp; data</Text>
            </View>
            <View style={chevronStyle}>
              <ChevronRight size={17} color="#A96832" />
            </View>
          </Pressable>
        </View>
      <Pressable
          hapticFeedback="medium"
          onPress={() => void handleSignOut()}
          disabled={isSigningOut}
          accessibilityRole="button"
          accessibilityLabel="Log out"
          style={{ height: 52, marginTop: 18, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#D7B493', opacity: isSigningOut ? 0.65 : 1 }}
        >
          <LinearGradient
            colors={['#C98A43', '#A96832', '#8C5535']}
            locations={[0, 0.62, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 15 }}
          />
          {isSigningOut ? <ActivityIndicator size="small" color="#FFFFFF" /> : <LogOut size={17} color="#FFFFFF" />}
          <Text style={{ marginLeft: 9, color: '#FFFFFF', fontSize: 13, fontWeight: '800' }}>
            {isSigningOut ? 'Logging out...' : 'Log out'}
          </Text>
        </Pressable>
      </ScrollView>

        <Modal
          visible={accountDataVisible}
          animationType="fade"
          transparent
          presentationStyle="overFullScreen"
          statusBarTranslucent
          onRequestClose={() => setAccountDataVisible(false)}
        >
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36,27,20,0.44)', paddingHorizontal: 24 }}>
            <LinearGradient
              colors={['#FFFFFF', '#FDF8F2', '#F4EAE0']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: '100%', maxWidth: 420, overflow: 'hidden', borderRadius: 28, borderWidth: 1, borderColor: '#D8C3A5', padding: 22, shadowColor: '#A96832', shadowOpacity: 0.2, shadowRadius: 24, elevation: 16 }}
            >
              <Pressable
                onPress={() => setAccountDataVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={{ position: 'absolute', right: 14, top: 14, height: 36, width: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: '#E5D5C2', backgroundColor: '#FFFFFF', zIndex: 2 }}
              >
                <X size={17} color="#8D8579" />
              </Pressable>
              <View style={{ height: 58, width: 58, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 19, borderWidth: 1, borderColor: '#E4C8B8', backgroundColor: '#F7E7DE' }}>
                <ShieldCheck size={26} color="#A96832" />
              </View>
              <Text style={{ marginTop: 14, color: '#241B14', fontSize: 21, fontWeight: '900', textAlign: 'center', letterSpacing: -0.3 }}>
                Account &amp; data
              </Text>
              <Text style={{ marginTop: 8, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                Review account controls and permanently remove your profile when you no longer want to use it.
              </Text>

              <View style={{ marginTop: 20, borderRadius: 18, borderWidth: 1, borderColor: '#EFE1D2', backgroundColor: 'rgba(255,255,255,0.82)', padding: 14 }}>
                <Text style={{ color: '#A96832', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 }}>ACCOUNT CONTROL</Text>
                <Text style={{ marginTop: 6, color: '#241B14', fontSize: 13, lineHeight: 18, fontWeight: '700' }}>
                  Permanently delete your account and associated game data.
                </Text>
              </View>

              <Pressable
                onPress={() => {
                  setAccountDataVisible(false);
                  if (user && !isGuest) setDeleteChoiceVisible(true);
                }}
                disabled={!user || isGuest}
                hapticFeedback="medium"
                accessibilityRole="button"
                accessibilityLabel="Delete account"
                style={{ height: 54, marginTop: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: '#C78F82', backgroundColor: '#B85D50', opacity: !user || isGuest ? 0.55 : 1, shadowColor: '#B85D50', shadowOpacity: 0.18, shadowRadius: 10, elevation: 4 }}
              >
                <Trash2 size={18} color="#FFFFFF" />
                <Text style={{ marginLeft: 8, color: '#FFFFFF', fontSize: 13, fontWeight: '900' }}>Delete account</Text>
              </Pressable>
            </LinearGradient>
          </View>
        </Modal>

        <Modal
          visible={deleteChoiceVisible}
          animationType="fade"
          transparent
          presentationStyle="overFullScreen"
          statusBarTranslucent
          onRequestClose={() => setDeleteChoiceVisible(false)}
        >
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36,27,20,0.44)', paddingHorizontal: 24 }}>
            <LinearGradient
              colors={['#FFFFFF', '#FFF9F6', '#F8EEE8']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{ width: '100%', maxWidth: 420, borderRadius: 28, borderWidth: 1, borderColor: '#D8C3A5', padding: 22, shadowColor: '#A96832', shadowOpacity: 0.2, shadowRadius: 24, elevation: 16 }}
            >
              <Pressable
                onPress={() => setDeleteChoiceVisible(false)}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={{ position: 'absolute', right: 14, top: 14, height: 36, width: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, borderWidth: 1, borderColor: '#E5D5C2', backgroundColor: '#FFFFFF', zIndex: 2 }}
              >
                <X size={17} color="#8D8579" />
              </Pressable>
              <View style={{ height: 58, width: 58, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 19, borderWidth: 1, borderColor: '#E4C8B8', backgroundColor: '#F7E7DE' }}>
                <Trash2 size={25} color="#B85D50" />
              </View>
              <Text style={{ marginTop: 14, color: '#241B14', fontSize: 21, fontWeight: '900', textAlign: 'center', letterSpacing: -0.3 }}>
                Delete your account?
              </Text>
              <Text style={{ marginTop: 8, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                Choose what you want to do next. Your account data cannot be recovered after permanent deletion.
              </Text>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
                <Pressable
                  onPress={() => {
                    setDeleteChoiceVisible(false);
                    void handleSignOut();
                  }}
                  disabled={isSigningOut}
                  accessibilityRole="button"
                  style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1.5, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF', opacity: isSigningOut ? 0.65 : 1 }}
                >
                  <Text style={{ color: '#A96832', fontSize: 12, fontWeight: '900' }}>Sign out</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDeleteChoiceVisible(false);
                    setDeleteError(null);
                    setDeleteConfirmVisible(true);
                  }}
                  hapticFeedback="medium"
                  accessibilityRole="button"
                  style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#B85D50' }}
                >
                  <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '900', textAlign: 'center' }}>Delete permanently</Text>
                </Pressable>
              </View>
            </LinearGradient>
          </View>
        </Modal>

        <Modal
          visible={deleteConfirmVisible}
          animationType="fade"
          transparent
          presentationStyle="overFullScreen"
          statusBarTranslucent
          onRequestClose={() => {
            if (!isDeletingAccount) {
              setDeleteConfirmVisible(false);
              setDeleteError(null);
            }
          }}
        >
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(36,27,20,0.44)', paddingHorizontal: 24 }}>
            <LinearGradient
              colors={['#FFFFFF', '#FFF9F6', '#F8EEE8']}
              style={{ width: '100%', maxWidth: 420, borderRadius: 24, borderWidth: 1, borderColor: '#D8C3A5', padding: 22, elevation: 16 }}
            >
              <Pressable
                onPress={() => {
                  if (!isDeletingAccount) {
                    setDeleteConfirmVisible(false);
                    setDeleteError(null);
                  }
                }}
                disabled={isDeletingAccount}
                accessibilityRole="button"
                accessibilityLabel="Close"
                style={{ position: 'absolute', right: 14, top: 14, height: 36, width: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#F3E7DE', zIndex: 2 }}
              >
                <X size={17} color="#8D8579" />
              </Pressable>
              <View style={{ height: 54, width: 54, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: '#F7E3DD' }}>
                <Trash2 size={24} color="#B85D50" />
              </View>
              <Text style={{ marginTop: 14, color: '#241B14', fontSize: 20, fontWeight: '900', textAlign: 'center' }}>
                Permanently delete account?
              </Text>
              <Text style={{ marginTop: 9, color: '#8D8579', fontSize: 13, lineHeight: 19, textAlign: 'center' }}>
                This action cannot be undone. Confirm to delete your account and sign out.
              </Text>
              {deleteError ? (
                <Text accessibilityLiveRegion="polite" style={{ marginTop: 12, color: '#B85D50', fontSize: 12, lineHeight: 17, textAlign: 'center', fontWeight: '700' }}>
                  {deleteError}
                </Text>
              ) : null}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 22 }}>
                <Pressable
                  onPress={() => {
                    setDeleteConfirmVisible(false);
                    setDeleteError(null);
                  }}
                  disabled={isDeletingAccount}
                  accessibilityRole="button"
                  style={{ flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 14, borderWidth: 1.5, borderColor: '#D8C3A5', backgroundColor: '#FFFFFF', opacity: isDeletingAccount ? 0.65 : 1 }}
                >
                  <Text style={{ color: '#A96832', fontSize: 12, fontWeight: '900' }}>Cancel</Text>
                </Pressable>
                <Pressable
                    onPress={() => void deleteAccount()}
                    disabled={isDeletingAccount}
                  accessibilityRole="button"
                    accessibilityLabel="Delete"
                    style={{ flex: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#B85D50', opacity: isDeletingAccount ? 0.75 : 1 }}
                >
                    {isDeletingAccount ? <ActivityIndicator size="small" color="#FFFFFF" /> : null}
                    <Text style={{ marginLeft: isDeletingAccount ? 8 : 0, color: '#FFFFFF', fontSize: 12, fontWeight: '900' }}>
                      {isDeletingAccount ? 'Deleting...' : 'Delete'}
                    </Text>
                </Pressable>
              </View>
            </LinearGradient>
          </View>
        </Modal>
    </SafeAreaView>
  );
}

const cardStyle = {
  overflow: 'hidden' as const,
  borderRadius: 28,
  borderWidth: 1,
  borderColor: '#D8C3A5',
  backgroundColor: '#FFFFFF',
  shadowColor: '#A96832',
  shadowOpacity: 0.13,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 6 },
  elevation: 6,
};

const iconStyle = {
  height: 48,
  width: 48,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  borderRadius: 16,
  borderColor: '#E7D7C3',
  borderWidth: 1,
};

const rowStyle = {
  minHeight: 76,
  flexDirection: 'row' as const,
  alignItems: 'center' as const,
  paddingHorizontal: 14,
  paddingVertical: 12,
};

const rowTextStyle = {
  flex: 1,
  marginHorizontal: 11,
  color: '#241B14',
  fontSize: 15,
  fontWeight: '800' as const,
};

const chevronStyle = {
  height: 32,
  width: 32,
  alignItems: 'center' as const,
  justifyContent: 'center' as const,
  borderRadius: 16,
  borderWidth: 1,
  borderColor: '#E7D7C3',
  backgroundColor: '#FBF4EA',
};

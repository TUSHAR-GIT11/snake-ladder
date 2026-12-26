import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect, useState } from 'react';
import { Alert, Animated, KeyboardAvoidingView, Platform, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { ArrowRight, CloudOff, Eye, EyeOff, LockKeyhole, Mail, UserRound } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HomeBackground } from '@/components/home/home-background';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';
import { normalizeReferralCode, validateReferralCode } from '@/services/referrals';
import { registerPendingSignupBonus } from '@/services/signup-bonus';

const BOARD_TILES = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

function BoardArt() {
  return (
    <View className="relative h-[112px] w-[112px] rotate-[-8deg] rounded-[19px] border border-[#EFD18B]/45 bg-[#F7E7BD] p-[6px] shadow-2xl shadow-black/30">
      <View className="flex-1 flex-row flex-wrap overflow-hidden rounded-[13px]">
        {BOARD_TILES.map((tile, index) => (
          <View key={tile} className={`h-1/3 w-1/3 items-center justify-center ${index % 2 === 0 ? 'bg-[#F4DFAE]' : 'bg-[#EED398]'}`}>
            <Text className="text-[8px] font-bold text-[#78633C]/70">{tile}</Text>
            {index === 4 ? <View className="absolute h-[14px] w-[14px] rounded-full border-[3px] border-[#D8993C] bg-[#F6C85F]" /> : null}
          </View>
        ))}
      </View>
      <View className="absolute left-[30px] top-[14px] h-[57px] w-[4px] rotate-[31deg] rounded-full bg-[#B86746]" />
      <View className="absolute left-[41px] top-[20px] h-[57px] w-[4px] rotate-[31deg] rounded-full bg-[#B86746]" />
      {[0, 1, 2, 3].map((rung) => (
        <View key={rung} className="absolute left-[31px] h-[3px] w-[14px] rotate-[31deg] rounded-full bg-[#F2BE86]" style={{ top: 25 + rung * 13 }} />
      ))}
      <View className="absolute -right-[7px] -top-[7px] h-[26px] w-[26px] items-center justify-center rounded-full border-2 border-[#F8E6B8] bg-[#D78555]">
        <Text className="text-[13px]">🐍</Text>
      </View>
    </View>
  );
}

type FieldProps = {
  label: string;
  placeholder: string;
  value: string;
  onChangeText: (value: string) => void;
  icon: React.ReactNode;
  keyboardType?: 'default' | 'email-address';
  autoCapitalize?: 'none' | 'words' | 'characters';
  secureTextEntry?: boolean;
  rightElement?: React.ReactNode;
  maxLength?: number;
  autoComplete?: 'name' | 'email' | 'password' | 'password-new';
  textContentType?: 'name' | 'emailAddress' | 'newPassword';
  onSubmitEditing?: () => void;
};

function FormField({
  label,
  placeholder,
  value,
  onChangeText,
  icon,
  keyboardType = 'default',
  autoCapitalize,
  secureTextEntry,
  rightElement,
  maxLength,
  autoComplete,
  textContentType,
  onSubmitEditing,
}: FieldProps) {
  return (
    <View className="mt-4">
      <Text className="mb-2 ml-1 text-[11px] font-bold tracking-[1.3px] text-[#8D8579]">{label}</Text>
      <View className="h-[54px] flex-row items-center rounded-2xl border border-[#E7D7C3] bg-white px-4">
        {icon}
        <TextInput
          className="ml-3 flex-1 py-0 text-[14px] text-[#241B14]"
          placeholder={placeholder}
          placeholderTextColor="#8D8579"
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          maxLength={maxLength}
          autoComplete={autoComplete}
          textContentType={textContentType}
          secureTextEntry={secureTextEntry}
          returnKeyType={onSubmitEditing ? 'done' : 'next'}
          onSubmitEditing={onSubmitEditing}
        />
        {rightElement}
      </View>
    </View>
  );
}

export default function SignupScreen() {
  const router = useRouter();
  const { startGuestSession } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [float] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2200, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [float]);

  const createAccount = async () => {
    if (!name.trim() || !email.trim() || !password || !confirmPassword) {
      Alert.alert('Complete your details', 'Please fill in every field to create your account.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert('Check your email', 'Enter a valid email address and try again.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Choose a stronger password', 'Use at least 8 characters for your password.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Passwords do not match', 'Check both password fields and try again.');
      return;
    }

    const normalizedReferralCode = normalizeReferralCode(referralCode);
    setIsSubmitting(true);
    if (normalizedReferralCode) {
      if (normalizedReferralCode.length !== 5) {
        setIsSubmitting(false);
        Alert.alert('Invalid referral code', 'Referral codes must be exactly 5 characters.');
        return;
      }
      if (!/^[A-Z0-9]{5}$/.test(normalizedReferralCode)) {
        setIsSubmitting(false);
        Alert.alert('Invalid referral code', 'Use only letters (A-Z) and numbers (0-9).');
        return;
      }
      try {
        const isValid = await validateReferralCode(normalizedReferralCode);
        if (!isValid) {
          setIsSubmitting(false);
          Alert.alert('Invalid referral code', 'Check the code with your friend and try again.');
          return;
        }
      } catch (error) {
        setIsSubmitting(false);
        Alert.alert(
          'Could not validate referral code',
          error instanceof Error ? error.message : 'Please try again.',
        );
        return;
      }
    }

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: name.trim(),
          ...(normalizedReferralCode ? { referral_code: normalizedReferralCode } : {}),
        },
      },
    });
    setIsSubmitting(false);
    if (error) {
      Alert.alert('Could not create account', error.message);
      return;
    }
    if (data.user?.id && data.user.identities?.length) {
      try {
        await registerPendingSignupBonus(data.user.id);
      } catch (bonusError) {
        console.error('[signup-bonus] Could not remember new signup', bonusError);
      }
    }
    if (data.session) {
      return;
    }
    Alert.alert('Check your email', 'We sent you a confirmation link. Confirm your email, then sign in.');
    router.replace('/login');
  };

  const continueAsGuest = async () => {
    try {
      await startGuestSession();
      router.replace('/home');
    } catch (error) {
      Alert.alert('Could not start guest mode', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-[#FDF6ED]" edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" />
      <HomeBackground />
      <KeyboardAvoidingView className="flex-1" behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 24, paddingTop: 8, paddingBottom: 24 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="mt-1 h-[132px] items-center justify-center overflow-visible">
            <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [5, -3] }) }] }}>
              <BoardArt />
            </Animated.View>
          </View>

          <View className="mt-3 items-center">
            <Text className="text-center text-[29px] font-black tracking-[-0.6px] text-[#241B14]">Create account</Text>
            <Text className="mt-1 text-center text-[14px] text-[#8D8579]">A little luck. A lot of good company.</Text>
          </View>

          <View className="mt-5">
            <FormField
              label="FULL NAME"
              placeholder="Your name"
              value={name}
              onChangeText={setName}
              icon={<UserRound size={18} color="#A96832" />}
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
            />
            <FormField
              label="EMAIL ADDRESS"
              placeholder="you@example.com"
              value={email}
              onChangeText={setEmail}
              icon={<Mail size={18} color="#A96832" />}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <FormField
              label="REFERRAL CODE (OPTIONAL)"
              placeholder="Enter a friend's code"
              value={referralCode}
              onChangeText={setReferralCode}
              icon={<UserRound size={18} color="#A96832" />}
              autoCapitalize="none"
              maxLength={5}
            />
            <FormField
              label="PASSWORD"
              placeholder="At least 8 characters"
              value={password}
              onChangeText={setPassword}
              icon={<LockKeyhole size={18} color="#A96832" />}
              secureTextEntry={!showPassword}
              autoComplete="password-new"
              textContentType="newPassword"
              rightElement={(
                <Pressable onPress={() => setShowPassword((current) => !current)} hitSlop={10} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={18} color="#A96832" /> : <Eye size={18} color="#A96832" />}
                </Pressable>
              )}
            />
            <FormField
              label="CONFIRM PASSWORD"
              placeholder="Enter your password again"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              icon={<LockKeyhole size={18} color="#A96832" />}
              secureTextEntry={!showConfirmPassword}
              autoComplete="password-new"
              textContentType="newPassword"
              onSubmitEditing={createAccount}
              rightElement={(
                <Pressable onPress={() => setShowConfirmPassword((current) => !current)} hitSlop={10} accessibilityLabel={showConfirmPassword ? 'Hide password' : 'Show password'}>
                  {showConfirmPassword ? <EyeOff size={18} color="#A96832" /> : <Eye size={18} color="#A96832" />}
                </Pressable>
              )}
            />
          </View>

          <Pressable hapticFeedback="medium" onPress={createAccount} disabled={isSubmitting} className="mt-6 h-[56px] flex-row items-center justify-center rounded-2xl bg-[#A96832] shadow-lg shadow-[#A96832]/20" style={({ pressed }) => ({ opacity: pressed || isSubmitting ? 0.78 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
            <Text className="mr-2 text-[15px] font-extrabold tracking-[0.3px] text-white">{isSubmitting ? 'Creating account...' : 'Create account'}</Text>
            <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />
          </Pressable>

          <Pressable onPress={() => void continueAsGuest()} className="mt-3 h-[52px] flex-row items-center justify-center rounded-2xl border border-[#D8C3A5] bg-white" accessibilityRole="button">
            <View className="mr-2 h-[30px] w-[30px] items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FFF8F2]">
              <CloudOff size={16} color="#A96832" strokeWidth={2} />
            </View>
            <Text className="text-[14px] font-extrabold text-[#A96832]">Play Offline as Guest</Text>
          </Pressable>

          <View className="mt-5 flex-row items-center justify-center">
            <Text className="text-[13px] text-[#8D8579]">Already have an account? </Text>
            <Link href="/login" asChild>
              <Pressable hitSlop={8}><Text className="text-[13px] font-bold text-[#A96832]">Sign in</Text></Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

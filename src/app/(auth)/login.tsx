import { HapticPressable as Pressable } from '@/components/ui/haptic-pressable';
import { useEffect, useState } from 'react';
import { Alert, Animated, KeyboardAvoidingView, Platform, ScrollView, StatusBar, Text, TextInput, View } from 'react-native';
import { Link, useRouter } from 'expo-router';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, CloudOff } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { HomeBackground } from '@/components/home/home-background';
import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';
import { hasUnshownSignupBonus } from '@/services/signup-bonus';

const BOARD = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

function BoardArt() {
  return (
    <View className="relative h-[142px] w-[142px] rotate-[-8deg] rounded-[22px] border border-[#EFD18B]/45 bg-[#F7E7BD] p-[7px] shadow-2xl shadow-black/30">
      <View className="flex-1 flex-row flex-wrap overflow-hidden rounded-[15px]">
        {BOARD.map((tile, index) => (
          <View
            key={tile}
            className={`h-1/3 w-1/3 items-center justify-center ${index % 2 === 0 ? 'bg-[#F4DFAE]' : 'bg-[#EED398]'}`}
          >
            <Text className="text-[10px] font-bold text-[#78633C]/70">{tile}</Text>
            {index === 4 ? <View className="absolute h-[17px] w-[17px] rounded-full border-[4px] border-[#D8993C] bg-[#F6C85F]" /> : null}
          </View>
        ))}
      </View>
      <View className="absolute left-[38px] top-[20px] h-[68px] w-[5px] rotate-[31deg] rounded-full bg-[#B86746]" />
      <View className="absolute left-[51px] top-[27px] h-[68px] w-[5px] rotate-[31deg] rounded-full bg-[#B86746]" />
      {[0, 1, 2, 3].map((rung) => (
        <View key={rung} className="absolute left-[39px] top-[30px] h-[3px] w-[17px] rotate-[31deg] rounded-full bg-[#F2BE86]" style={{ top: 33 + rung * 15 }} />
      ))}
      <View className="absolute -right-[8px] -top-[8px] h-[30px] w-[30px] items-center justify-center rounded-full border-2 border-[#F8E6B8] bg-[#D78555]">
        <Text className="text-[15px]">🐍</Text>
      </View>
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const { startGuestSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [float] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(float, { toValue: 1, duration: 2100, useNativeDriver: true }),
        Animated.timing(float, { toValue: 0, duration: 2100, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [float]);

  const submit = async () => {
    if (!email.trim() || !password) {
      Alert.alert('Almost there', 'Enter your email and password to roll in.');
      return;
    }
    setIsSubmitting(true);
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setIsSubmitting(false);
    if (error) {
      Alert.alert('Could not sign in', error.message);
      return;
    }
    try {
      if (data.user && await hasUnshownSignupBonus(data.user.id)) return;
    } catch (bonusError) {
      console.error('[signup-bonus] Could not check pending signup bonus', bonusError);
    }
    router.replace('/home');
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
          <View className="mt-2 h-[172px] items-center justify-center overflow-visible">
            <Animated.View style={{ transform: [{ translateY: float.interpolate({ inputRange: [0, 1], outputRange: [9, 1] }) }] }}>
              <BoardArt />
            </Animated.View>
          </View>

          <View className="mt-7 items-center">
            <Text className="text-center text-[29px] font-black tracking-[-0.6px] text-[#241B14]">Welcome back</Text>
            <Text className="mt-1 text-center text-[14px] text-[#8D8579]">Your seat at the board is waiting.</Text>
          </View>

          <View className="mt-6">
            <Text className="mb-2 ml-1 text-[11px] font-bold tracking-[1.3px] text-[#8D8579]">EMAIL ADDRESS</Text>
            <View className="h-[54px] flex-row items-center rounded-2xl border border-[#E7D7C3] bg-white px-4">
              <Mail size={18} color="#A96832" />
              <TextInput
                className="ml-3 flex-1 py-0 text-[14px] text-[#241B14]"
                placeholder="you@example.com"
                placeholderTextColor="#8D8579"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
              />
            </View>
          </View>

          <View className="mt-4">
            <View className="mb-2 flex-row items-center justify-between px-1">
              <Text className="text-[11px] font-bold tracking-[1.3px] text-[#8D8579]">PASSWORD</Text>
            </View>
            <View className="h-[54px] flex-row items-center rounded-2xl border border-[#E7D7C3] bg-white px-4">
              <LockKeyhole size={18} color="#A96832" />
              <TextInput
                className="ml-3 flex-1 py-0 text-[14px] text-[#241B14]"
                placeholder="Enter your password"
                placeholderTextColor="#8D8579"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                autoComplete="password"
                textContentType="password"
                returnKeyType="done"
                onSubmitEditing={submit}
              />
              <Pressable onPress={() => setShowPassword((current) => !current)} hitSlop={10} accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}>
                {showPassword ? <EyeOff size={18} color="#A96832" /> : <Eye size={18} color="#A96832" />}
              </Pressable>
            </View>
          </View>

          <Pressable className="mt-4 flex-row items-center self-start" onPress={() => setRemember((current) => !current)} accessibilityRole="checkbox" accessibilityState={{ checked: remember }}>
            <View className={`mr-2 h-[17px] w-[17px] items-center justify-center rounded-[5px] border ${remember ? 'border-[#A96832] bg-[#A96832]' : 'border-[#C8B49A]'}`}>
              {remember ? <Check size={12} color="#FFFFFF" strokeWidth={3} /> : null}
            </View>
            <Text className="text-[12px] text-[#8D8579]">Keep me signed in</Text>
          </Pressable>

          <Pressable hapticFeedback="medium" onPress={submit} disabled={isSubmitting} className="mt-5 h-[56px] flex-row items-center justify-center rounded-2xl bg-[#A96832] shadow-lg shadow-[#A96832]/20" style={({ pressed }) => ({ opacity: pressed || isSubmitting ? 0.78 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}>
            <Text className="mr-2 text-[15px] font-extrabold tracking-[0.3px] text-white">{isSubmitting ? 'Signing in...' : 'Sign in'}</Text>
            <ArrowRight size={18} color="#FFFFFF" strokeWidth={2.5} />
          </Pressable>

          <Pressable onPress={() => void continueAsGuest()} className="mt-3 h-[52px] flex-row items-center justify-center rounded-2xl border border-[#D8C3A5] bg-white" accessibilityRole="button">
            <View className="mr-2 h-[30px] w-[30px] items-center justify-center rounded-full border border-[#E7D7C3] bg-[#FFF8F2]">
              <CloudOff size={16} color="#A96832" strokeWidth={2} />
            </View>
            <Text className="text-[14px] font-extrabold text-[#A96832]">Play Offline as Guest</Text>
          </Pressable>

          <View className="mt-5 flex-row items-center justify-center">
            <Text className="text-[13px] text-[#8D8579]">New to the board? </Text>
            <Link href="/signup" asChild>
              <Pressable hitSlop={8}><Text className="text-[13px] font-bold text-[#A96832]">Create account</Text></Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

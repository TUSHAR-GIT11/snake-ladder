import { useEffect } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Crown } from 'lucide-react-native';
import { useAuth } from '@/contexts/auth-context';

export default function SplashScreen() {
  const router = useRouter();
  const { user, isGuest, loading } = useAuth();

  useEffect(() => {
    if (!loading) router.replace(user || isGuest ? '/home' : '/login');
  }, [isGuest, loading, router, user]);

  return (
    <SafeAreaView className="flex-1 bg-[#064E46]">
      <View className="flex-1 items-center justify-center">
        <Crown size={75} color="#FFC629" fill="#FFC629" />
        <Text className="mt-4 text-4xl font-extrabold text-white">Snakes &</Text>
        <Text className="text-4xl font-extrabold text-[#FFC629]">Ladders</Text>
        <Text className="mt-8 text-white">Loading...</Text>
      </View>
    </SafeAreaView>
  );
}

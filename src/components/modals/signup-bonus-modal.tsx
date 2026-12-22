import { useEffect } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { CircleDollarSign } from 'lucide-react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  LinearGradient as SvgLinearGradient,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

type SignupBonusModalProps = {
  visible: boolean;
  onAwesome: () => void;
};

function SignupGiftArtwork() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 360 220"
      preserveAspectRatio="xMidYMid meet"
      accessible
      accessibilityLabel="An open red and gold gift box with coins"
    >
      <Defs>
        <RadialGradient id="signupGiftGlow" cx="50%" cy="70%" rx="58%" ry="55%">
          <Stop offset="0" stopColor="#FFE477" stopOpacity="0.5" />
          <Stop offset="0.55" stopColor="#D69D2B" stopOpacity="0.19" />
          <Stop offset="1" stopColor="#0A4C3D" stopOpacity="0" />
        </RadialGradient>
        <SvgLinearGradient id="signupBoxRed" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#FF5140" />
          <Stop offset="0.55" stopColor="#E52A24" />
          <Stop offset="1" stopColor="#B71920" />
        </SvgLinearGradient>
        <SvgLinearGradient id="signupGold" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#FFF5A4" />
          <Stop offset="0.38" stopColor="#FFD942" />
          <Stop offset="0.72" stopColor="#F4A914" />
          <Stop offset="1" stopColor="#C9750B" />
        </SvgLinearGradient>
        <SvgLinearGradient id="signupLid" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0" stopColor="#FF5C43" />
          <Stop offset="1" stopColor="#C91E25" />
        </SvgLinearGradient>
      </Defs>

      <Ellipse cx="180" cy="153" rx="157" ry="76" fill="url(#signupGiftGlow)" />
      <Path d="M180 105 L40 16 M180 105 L91 0 M180 105 L139 0 M180 105 L222 0 M180 105 L278 5 M180 105 L335 25" stroke="#FFD95C" strokeOpacity="0.2" strokeWidth="3" />
      <Ellipse cx="180" cy="198" rx="77" ry="10" fill="#001D17" fillOpacity="0.58" />

      <G>
        <Path d="M101 112 L180 132 L180 199 L108 181 Z" fill="#D92C25" stroke="#F59B31" strokeWidth="2" />
        <Path d="M180 132 L259 111 L251 181 L180 199 Z" fill="url(#signupBoxRed)" stroke="#F59B31" strokeWidth="2" />
        <Path d="M157 126 L180 132 L180 199 L157 193 Z" fill="url(#signupGold)" />
        <Path d="M180 132 L203 126 L203 193 L180 199 Z" fill="#F9B322" />
        <Polygon points="101,112 180,94 259,111 180,132" fill="#F04732" stroke="#FFBE42" strokeWidth="2" />
        <Path d="M101 112 L259 111" stroke="#FFE071" strokeWidth="4" />
      </G>

      <G rotation="-8" origin="180, 91">
        <Path d="M110 76 L244 51 L258 99 L124 124 Z" fill="url(#signupLid)" stroke="#F9A837" strokeWidth="2.5" />
        <Path d="M158 67 L185 62 L199 109 L172 114 Z" fill="url(#signupGold)" />
        <Path d="M118 83 L251 58" stroke="#FF8261" strokeOpacity="0.72" strokeWidth="3" />
      </G>

      <G>
        <Ellipse cx="147" cy="111" rx="25" ry="9" fill="#F8AF18" stroke="#FFE36A" strokeWidth="2" />
        <Path d="M122 111 L122 119 Q147 133 172 119 L172 111" fill="#E99210" stroke="#FFD64A" strokeWidth="1.5" />
        <Ellipse cx="147" cy="110" rx="25" ry="8" fill="url(#signupGold)" />
        <Ellipse cx="211" cy="107" rx="24" ry="8" fill="#F8B51E" stroke="#FFE36A" strokeWidth="2" />
        <Path d="M187 107 L187 115 Q211 128 235 115 L235 107" fill="#D98A0D" stroke="#FFD64A" strokeWidth="1.5" />
        <Ellipse cx="211" cy="106" rx="24" ry="7" fill="url(#signupGold)" />
        <Ellipse cx="180" cy="98" rx="31" ry="11" fill="#E68F0B" stroke="#FFE879" strokeWidth="2" />
        <Path d="M149 98 L149 110 Q180 128 211 110 L211 98" fill="#E99A10" stroke="#FFD64A" strokeWidth="1.5" />
        <Ellipse cx="180" cy="97" rx="31" ry="10" fill="url(#signupGold)" stroke="#FFF08A" strokeWidth="1.5" />
        <Circle cx="180" cy="97" r="13" fill="#F5B91D" stroke="#FFF18C" strokeWidth="2" />
        <Path d="M176 91 L183 91 Q188 91 188 95 Q188 98 184 99 L177 100 Q173 101 173 104 Q173 108 178 108 L185 108 M180 88 L180 111" fill="none" stroke="#FFF5A3" strokeWidth="2" strokeLinecap="round" />
      </G>

      <G>
        <Path d="M143 43 C119 15 88 25 97 48 C104 64 126 67 151 59" fill="none" stroke="#B96A12" strokeOpacity="0.65" strokeWidth="13" strokeLinecap="round" />
        <Path d="M143 40 C119 12 88 22 97 45 C104 61 126 64 151 56" fill="none" stroke="url(#signupGold)" strokeWidth="10" strokeLinecap="round" />
        <Path d="M217 42 C240 13 271 22 263 46 C257 62 234 65 209 57" fill="none" stroke="#B96A12" strokeOpacity="0.65" strokeWidth="13" strokeLinecap="round" />
        <Path d="M217 39 C240 10 271 19 263 43 C257 59 234 62 209 54" fill="none" stroke="url(#signupGold)" strokeWidth="10" strokeLinecap="round" />
        <Path d="M165 52 L160 78 L181 69 L200 80 L194 52" fill="url(#signupGold)" stroke="#FFF09A" strokeWidth="2" />
        <Circle cx="180" cy="52" r="12" fill="url(#signupGold)" stroke="#FFF09A" strokeWidth="2" />
      </G>

      <G rotation="-25" origin="71, 72">
        <Ellipse cx="71" cy="72" rx="15" ry="21" fill="url(#signupGold)" stroke="#FFF09A" strokeWidth="2" />
        <Ellipse cx="71" cy="72" rx="9" ry="14" fill="none" stroke="#FFF5B2" strokeWidth="2" />
      </G>
      <G rotation="25" origin="291, 83">
        <Ellipse cx="291" cy="83" rx="15" ry="21" fill="url(#signupGold)" stroke="#FFF09A" strokeWidth="2" />
        <Ellipse cx="291" cy="83" rx="9" ry="14" fill="none" stroke="#FFF5B2" strokeWidth="2" />
      </G>

      <Path d="M49 29 C57 34 61 41 59 49 C51 46 46 40 44 33 Z" fill="#2FD4C2" />
      <Path d="M307 42 C313 34 320 31 328 33 C324 41 318 46 310 47 Z" fill="#EA4B9D" />
      <Path d="M37 139 L46 134 L53 141 L45 147 Z" fill="#62A7FF" />
      <Path d="M313 127 L331 119 L336 126 L318 136 Z" fill="#FFC62D" />
      <Circle cx="67" cy="20" r="3" fill="#FFD22D" />
      <Circle cx="301" cy="24" r="3" fill="#FFD22D" />
      <Path d="M53 94 L58 85 L63 94 L72 99 L63 104 L58 113 L53 104 L44 99 Z" fill="#FFD94D" />
      <Path d="M299 55 L304 46 L309 55 L318 60 L309 65 L304 74 L299 65 L290 60 Z" fill="#FFD94D" />
    </Svg>
  );
}

export function SignupBonusModal({ visible, onAwesome }: SignupBonusModalProps) {
  const opacity = useSharedValue(0);
  const scale = useSharedValue(0.9);

  useEffect(() => {
    if (visible) {
      opacity.value = withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) });
      scale.value = withSpring(1, { damping: 18, stiffness: 145 });
    } else {
      opacity.value = 0;
      scale.value = 0.9;
    }
  }, [opacity, scale, visible]);

  const entranceStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ scale: scale.value }],
  }));

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onAwesome}
    >
      <View className="flex-1 items-center justify-center bg-[#020B09]/85 px-4 py-6">
        <ScrollView
          className="w-full"
          style={{ flex: 1 }}
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            alignItems: 'center',
            paddingVertical: 12,
          }}
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <Animated.View style={[{ width: '100%', maxWidth: 420 }, entranceStyle]}>
            <View
              style={{
                borderRadius: 30,
                shadowColor: '#E9BD56',
                shadowOpacity: 0.48,
                shadowRadius: 24,
                shadowOffset: { width: 0, height: 0 },
                elevation: 18,
              }}
            >
              <LinearGradient
                colors={['#075345', '#063A32', '#042D28']}
                locations={[0, 0.48, 1]}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.9, y: 1 }}
                style={{
                  overflow: 'hidden',
                  alignItems: 'center',
                  borderRadius: 34,
                  borderWidth: 2,
                  borderColor: '#F7C747',
                  paddingHorizontal: 24,
                  paddingTop: 12,
                  paddingBottom: 20,
                }}
              >
                <View style={{ width: '100%', height: 204 }}>
                  <SignupGiftArtwork />
                </View>

                <View
                  style={{
                    width: '100%',
                    height: 68,
                    marginTop: -4,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Svg
                    width="100%"
                    height="100%"
                    viewBox="0 0 360 78"
                    style={{ position: 'absolute' }}
                  >
                    <Defs>
                      <SvgLinearGradient id="signupBanner" x1="0%" y1="0%" x2="0%" y2="100%">
                        <Stop offset="0" stopColor="#F84B37" />
                        <Stop offset="0.55" stopColor="#E62F26" />
                        <Stop offset="1" stopColor="#B51B20" />
                      </SvgLinearGradient>
                    </Defs>
                    <Path d="M37 18 L0 28 L18 51 L4 69 L48 57 Z" fill="#A91D20" />
                    <Path d="M323 18 L360 28 L342 51 L356 69 L312 57 Z" fill="#A91D20" />
                    <Path
                      d="M31 17 Q180 -2 329 17 L326 56 Q180 77 34 56 Z"
                      fill="url(#signupBanner)"
                      stroke="#FF9B42"
                      strokeWidth="2"
                    />
                    <Path d="M44 21 Q180 5 316 21" fill="none" stroke="#FF7551" strokeWidth="2" />
                  </Svg>
                  <Text className="text-[23px] font-black tracking-[-0.5px] text-white">
                    🎉 Signup Bonus!
                  </Text>
                </View>

                <Text className="mt-2 text-center text-[16px] font-semibold text-[#F2F4EC]">
                  Welcome to Snake &amp; Ladder! 🐍 🎲
                </Text>

                <View
                  style={{
                    width: '86%',
                    height: 74,
                    marginTop: 16,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: 23,
                    borderWidth: 2,
                    borderColor: '#F6C84E',
                    backgroundColor: 'rgba(0, 25, 21, 0.28)',
                    paddingHorizontal: 8,
                    shadowColor: '#FFD64D',
                    shadowOpacity: 0.3,
                    shadowRadius: 10,
                  }}
                >
                  <View className="mr-2.5 h-[48px] w-[48px] items-center justify-center rounded-full border-2 border-[#FFF3A1] bg-[#F8B91E]">
                    <CircleDollarSign size={35} color="#FFF38D" strokeWidth={2} />
                  </View>
                  <Text className="text-[32px] font-black tracking-[-1px] text-[#FFD633]">
                    +100 Coins
                  </Text>
                </View>

                <Text className="mt-3 max-w-[290px] text-center text-[16px] leading-[23px] text-[#F2F4EC]">
                  100 coins have been added to your wallet!
                </Text>

                <Pressable
                  onPress={onAwesome}
                  accessibilityRole="button"
                  accessibilityLabel="Awesome! Go to Home"
                  className="mt-4 w-[86%] overflow-hidden rounded-full border-2 border-[#FFF17A]"
                  style={({ pressed }) => ({
                    opacity: pressed ? 0.9 : 1,
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                  })}
                >
                  <LinearGradient
                    colors={['#FFE55C', '#FFC21F', '#F3A80D']}
                    locations={[0, 0.55, 1]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    className="h-[84px] flex-row items-center justify-center"
                  >
                    <Text
                      className="text-center text-[22px] font-black tracking-[0.2px] text-[#5A3017]"
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      Awesome!
                    </Text>
                  </LinearGradient>
                </Pressable>
              </LinearGradient>
            </View>
          </Animated.View>
        </ScrollView>
      </View>
    </Modal>
  );
}

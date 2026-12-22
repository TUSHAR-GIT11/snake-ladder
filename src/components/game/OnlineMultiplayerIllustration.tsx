import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';

export function OnlineMultiplayerIllustration() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 240 240"
      preserveAspectRatio="xMidYMid meet"
      accessible
      accessibilityLabel="A golden globe with a glowing Wi-Fi symbol and orbital ring"
    >
      <Defs>
        <RadialGradient id="aura" cx="50%" cy="48%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#C8A04B" stopOpacity="0.22" />
          <Stop offset="0.64" stopColor="#5E9A64" stopOpacity="0.1" />
          <Stop offset="1" stopColor="#0A3529" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="globeSurface" cx="32%" cy="24%" rx="82%" ry="86%">
          <Stop offset="0" stopColor="#2B8972" />
          <Stop offset="0.48" stopColor="#12614F" />
          <Stop offset="0.82" stopColor="#064238" />
          <Stop offset="1" stopColor="#022B26" />
        </RadialGradient>
        <LinearGradient id="globeRim" x1="20%" y1="8%" x2="86%" y2="94%">
          <Stop offset="0" stopColor="#FFF1A4" />
          <Stop offset="0.24" stopColor="#EBC95D" />
          <Stop offset="0.64" stopColor="#9E641D" />
          <Stop offset="0.9" stopColor="#F4D66E" />
          <Stop offset="1" stopColor="#FFF0A3" />
        </LinearGradient>
        <LinearGradient id="orbitalGold" x1="8%" y1="14%" x2="92%" y2="86%">
          <Stop offset="0" stopColor="#FFF3AD" />
          <Stop offset="0.3" stopColor="#E5AE3D" />
          <Stop offset="0.72" stopColor="#A96A1E" />
          <Stop offset="1" stopColor="#FFE788" />
        </LinearGradient>
        <LinearGradient id="wifiGold" x1="50%" y1="0%" x2="50%" y2="100%">
          <Stop offset="0" stopColor="#FFF7C6" />
          <Stop offset="0.38" stopColor="#FFD65F" />
          <Stop offset="1" stopColor="#E89022" />
        </LinearGradient>
        <ClipPath id="globeClip">
          <Circle cx="120" cy="116" r="55" />
        </ClipPath>
      </Defs>

      <Ellipse cx="120" cy="120" rx="105" ry="105" fill="url(#aura)" />
      <Ellipse
        cx="120"
        cy="191"
        rx="58"
        ry="11"
        fill="#00140F"
        fillOpacity="0.72"
      />

      <G rotation="-19" origin="120, 116">
        <Ellipse
          cx="120"
          cy="116"
          rx="91"
          ry="28"
          fill="none"
          stroke="#E8AE43"
          strokeOpacity="0.19"
          strokeWidth="9"
        />
        <Ellipse
          cx="120"
          cy="116"
          rx="91"
          ry="28"
          fill="none"
          stroke="url(#orbitalGold)"
          strokeOpacity="0.78"
          strokeWidth="2"
        />
      </G>

      <Circle
        cx="120"
        cy="116"
        r="58"
        fill="none"
        stroke="#F6C95F"
        strokeOpacity="0.18"
        strokeWidth="10"
      />
      <Circle cx="120" cy="116" r="55" fill="url(#globeSurface)" />

      <G clipPath="url(#globeClip)">
        <Ellipse
          cx="120"
          cy="116"
          rx="26"
          ry="55"
          fill="none"
          stroke="#A9D49A"
          strokeOpacity="0.2"
          strokeWidth="1.2"
        />
        <Ellipse
          cx="120"
          cy="116"
          rx="48"
          ry="55"
          fill="none"
          stroke="#A9D49A"
          strokeOpacity="0.16"
          strokeWidth="1"
        />
        <Path
          d="M66 103c17-8 35-11 54-11s37 3 54 11M67 128c17 8 35 11 53 11s37-3 53-11"
          fill="none"
          stroke="#B8D7A2"
          strokeOpacity="0.19"
          strokeWidth="1"
        />
        <Path
          d="M82 79c6 4 11 9 12 16l-7 8-10 2-4 9-9-2-4-10 6-14 8-7zm38-13 12 5 5 8-8 7-11-3-7-8zm34 26 9 2 9 9-5 8-12-2-7-8zm-65 40 11 3 7 9-4 12-10 4-7-9-5-11zm43 15 9-5 12 3 2 10-10 7-11-3z"
          fill="#D9C375"
          fillOpacity="0.33"
        />
        <Path
          d="M80 71c-16 13-25 34-21 56 4 23 19 41 41 49"
          fill="none"
          stroke="#F6E8A6"
          strokeOpacity="0.46"
          strokeWidth="3"
        />
      </G>

      <Circle
        cx="120"
        cy="116"
        r="55"
        fill="none"
        stroke="url(#globeRim)"
        strokeWidth="3"
      />
      <Path
        d="M88 73c8-6 18-10 29-11"
        fill="none"
        stroke="#FFF8D6"
        strokeOpacity="0.82"
        strokeLinecap="round"
        strokeWidth="2"
      />
      <Circle cx="87" cy="75" r="2" fill="#FFF6C6" />

      <G
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <Path
          d="M99 112q21-19 42 0"
          stroke="#FFBE35"
          strokeOpacity="0.38"
          strokeWidth="12"
        />
        <Path
          d="M104 119q16-14 32 0"
          stroke="#FFBE35"
          strokeOpacity="0.38"
          strokeWidth="11"
        />
        <Path
          d="M110 126q10-8 20 0"
          stroke="#FFBE35"
          strokeOpacity="0.38"
          strokeWidth="10"
        />
        <Path
          d="M99 112q21-19 42 0M104 119q16-14 32 0M110 126q10-8 20 0"
          stroke="url(#wifiGold)"
          strokeWidth="4"
        />
      </G>
      <Circle cx="120" cy="134" r="3.3" fill="#FFB62E" fillOpacity="0.4" />
      <Circle cx="120" cy="133" r="2.6" fill="url(#wifiGold)" />
      <Circle cx="119" cy="132" r="0.8" fill="#FFFCE7" />

      <Path
        d="M37 139c12 15 32 24 55 27"
        fill="none"
        stroke="#F9D568"
        strokeOpacity="0.4"
        strokeLinecap="round"
        strokeWidth="3"
      />
      <G rotation="-19" origin="120, 116">
        <Path
          d="M39 132c13 17 35 27 61 29"
          fill="none"
          stroke="#F5B640"
          strokeOpacity="0.28"
          strokeLinecap="round"
          strokeWidth="8"
        />
        <Path
          d="M39 132c13 17 35 27 61 29"
          fill="none"
          stroke="url(#orbitalGold)"
          strokeLinecap="round"
          strokeWidth="3"
        />
        <Path
          d="M181 72c11 5 18 12 21 20"
          fill="none"
          stroke="url(#orbitalGold)"
          strokeLinecap="round"
          strokeWidth="2"
        />
      </G>
      <Circle cx="44" cy="137" r="2.2" fill="#FFF0A2" />
      <Circle cx="197" cy="86" r="1.8" fill="#FFE18A" />
      <Path
        d="M158 57l2.4 5.2 5.6 1.1-5.6 1.2-2.4 5.1-1.2-5.1-5.2-1.2 5.2-1.1z"
        fill="#FFF0A2"
        fillOpacity="0.9"
      />
    </Svg>
  );
}

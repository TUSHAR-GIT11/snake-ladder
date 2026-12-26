import Svg, {
  Circle,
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
      accessibilityLabel="Two connected players linked through a premium emerald room gateway"
    >
      <Defs>
        <RadialGradient id="aura" cx="50%" cy="48%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#F1C96A" stopOpacity="0.24" />
          <Stop offset="0.58" stopColor="#78A879" stopOpacity="0.11" />
          <Stop offset="1" stopColor="#0A3529" stopOpacity="0" />
        </RadialGradient>
        <RadialGradient id="emerald" cx="34%" cy="22%" rx="78%" ry="84%">
          <Stop offset="0" stopColor="#36A27C" />
          <Stop offset="0.48" stopColor="#176651" />
          <Stop offset="0.82" stopColor="#0A4A3D" />
          <Stop offset="1" stopColor="#06372F" />
        </RadialGradient>
        <LinearGradient id="gold" x1="12%" y1="4%" x2="88%" y2="96%">
          <Stop offset="0" stopColor="#FFF1A4" />
          <Stop offset="0.22" stopColor="#EBC95D" />
          <Stop offset="0.62" stopColor="#A96A22" />
          <Stop offset="0.9" stopColor="#F4D66E" />
          <Stop offset="1" stopColor="#FFF0A3" />
        </LinearGradient>
        <LinearGradient id="cream" x1="20%" y1="0%" x2="82%" y2="100%">
          <Stop offset="0" stopColor="#FFF8DF" />
          <Stop offset="0.62" stopColor="#F2D58A" />
          <Stop offset="1" stopColor="#D6A74D" />
        </LinearGradient>
        <LinearGradient id="bronze" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor="#D9B36A" />
          <Stop offset="1" stopColor="#7A4A1D" />
        </LinearGradient>
      </Defs>

      <Ellipse cx="120" cy="120" rx="105" ry="105" fill="url(#aura)" />
      <Ellipse cx="120" cy="194" rx="64" ry="13" fill="#06372F" fillOpacity="0.18" />

      <G fill="none" strokeLinecap="round" strokeLinejoin="round">
        <Path d="M67 139c11-18 29-29 53-29 24 0 42 11 53 29" stroke="#A96932" strokeOpacity="0.18" strokeWidth="12" />
        <Path d="M67 139c11-18 29-29 53-29 24 0 42 11 53 29" stroke="url(#gold)" strokeOpacity="0.92" strokeWidth="3" />
        <Path d="M67 139c11 18 29 29 53 29 24 0 42-11 53-29" stroke="#A96932" strokeOpacity="0.14" strokeWidth="10" />
        <Path d="M67 139c11 18 29 29 53 29 24 0 42-11 53-29" stroke="url(#gold)" strokeOpacity="0.72" strokeWidth="2" />
      </G>

      <G>
        <Ellipse cx="120" cy="118" rx="49" ry="49" fill="#06372F" fillOpacity="0.12" />
        <Circle cx="120" cy="118" r="43" fill="url(#emerald)" stroke="url(#gold)" strokeWidth="4" />
        <Circle cx="120" cy="118" r="35" fill="none" stroke="#B9D89B" strokeOpacity="0.22" strokeWidth="1.5" />
        <Path d="M120 77c-9 9-14 20-14 41 0 21 5 32 14 41 9-9 14-20 14-41 0-21-5-32-14-41z" fill="none" stroke="#D4E2B5" strokeOpacity="0.16" strokeWidth="1.2" />
        <Path d="M82 110c12 6 25 9 38 9s26-3 38-9M82 126c12-6 25-9 38-9s26 3 38 9" fill="none" stroke="#D4E2B5" strokeOpacity="0.16" strokeWidth="1.2" />
      </G>

      <G>
        <Circle cx="120" cy="118" r="25" fill="url(#cream)" stroke="#FFF5C7" strokeWidth="1.5" />
        <Circle cx="120" cy="118" r="19" fill="#C7A45A" fillOpacity="0.22" />
        <Path d="M109 122c0-7 5-12 11-12s11 5 11 12v5h-22z" fill="#174C3E" />
        <Circle cx="120" cy="101" r="7" fill="#174C3E" />
        <Path d="M113 101c2-5 12-7 15-1" fill="none" stroke="#FFF1B4" strokeOpacity="0.55" strokeLinecap="round" strokeWidth="2" />
        <Circle cx="120" cy="118" r="4" fill="#D8AF54" stroke="#FFF2B4" strokeWidth="1" />
      </G>

      <G>
        <Ellipse cx="66" cy="147" rx="31" ry="31" fill="#06372F" fillOpacity="0.12" />
        <Circle cx="66" cy="147" r="27" fill="url(#gold)" />
        <Circle cx="66" cy="147" r="22" fill="#FFF8E8" />
        <Circle cx="66" cy="141" r="7" fill="#062F2A" />
        <Path d="M52 161c2-10 8-15 14-15s12 5 14 15" fill="#1A5A4A" />
        <Circle cx="66" cy="147" r="27" fill="none" stroke="#FFF1A4" strokeOpacity="0.42" strokeWidth="2" />
      </G>

      <G>
        <Ellipse cx="174" cy="147" rx="31" ry="31" fill="#06372F" fillOpacity="0.12" />
        <Circle cx="174" cy="147" r="27" fill="url(#gold)" />
        <Circle cx="174" cy="147" r="22" fill="#FFF8E8" />
        <Circle cx="174" cy="141" r="7" fill="#17664B" />
        <Path d="M160 161c2-10 8-15 14-15s12 5 14 15" fill="#238058" />
        <Circle cx="174" cy="147" r="27" fill="none" stroke="#FFF1A4" strokeOpacity="0.42" strokeWidth="2" />
      </G>

      <G>
        <Path d="M100 63l20-11 20 11-4 15h-32z" fill="url(#gold)" stroke="#FFF2B1" strokeWidth="1.2" strokeLinejoin="round" />
        <Path d="M104 78h32l-3 7h-26z" fill="url(#bronze)" />
        <Circle cx="120" cy="52" r="3.5" fill="#FFF1A4" stroke="#A96832" strokeWidth="1" />
      </G>

      <G>
        <Circle cx="120" cy="38" r="2" fill="#F4C76B" />
        <Circle cx="120" cy="38" r="7" fill="none" stroke="#F4C76B" strokeOpacity="0.24" strokeWidth="1" />
        <Circle cx="49" cy="106" r="2" fill="#F4C76B" />
        <Circle cx="191" cy="106" r="2" fill="#F4C76B" />
        <Path d="M38 124l2.5 5.5L46 132l-5.5 2.5L38 140l-2.5-5.5L30 132l5.5-2.5z" fill="#FFF0A2" fillOpacity="0.78" />
        <Path d="M202 72l2 4.5L209 79l-5 2-2 4.5L200 81l-5-2 5-2.5z" fill="#FFF0A2" fillOpacity="0.78" />
      </G>
    </Svg>
  );
}

import { Image, Text, View } from 'react-native';
import { UserRound } from 'lucide-react-native';

const avatar1 = require('../../../assets/images/avatar1.jpg');
const avatar2 = require('../../../assets/images/avatar2.webp');

export type ProfileAvatarSelection = 'avatar1' | 'avatar2' | 'initials';

export function getProfileAvatarSelection(value: unknown): ProfileAvatarSelection {
  return value === 'avatar2' || value === 'initials' || value === 'avatar1'
    ? value
    : 'avatar1';
}

export function ProfileAvatar({
  name,
  selection,
  size = 48,
}: {
  name: string;
  selection: unknown;
  size?: number;
}) {
  const selected = getProfileAvatarSelection(selection);
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'P';

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderRadius: size / 2,
        borderWidth: 1,
        borderColor: '#E7D7C3',
        backgroundColor: '#FBF4EA',
      }}
      accessibilityLabel={`${name}'s profile picture`}
    >
      {selected === 'initials' ? (
        <Text style={{ color: '#A96832', fontSize: size * 0.34, fontWeight: '900' }}>
          {initials}
        </Text>
      ) : selected === 'avatar2' ? (
        <Image
          source={avatar2}
          resizeMode="cover"
          style={{ width: size, height: size }}
          accessibilityLabel={`${name}'s profile picture`}
        />
      ) : (
        <Image
          source={avatar1}
          resizeMode="cover"
          style={{ width: size, height: size }}
          accessibilityLabel={`${name}'s profile picture`}
        />
      )}
    </View>
  );
}

export function GuestAvatar({ size = 48 }: { size?: number }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: size / 2,
        backgroundColor: '#FBF4EA',
      }}
    >
      <UserRound size={size * 0.46} color="#A96832" strokeWidth={1.8} />
    </View>
  );
}

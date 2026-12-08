// Colours and type from the Bro mockup: purple header, white cards, pastel tiles.
export const colors = {
  purple: '#5B3FC4',
  purpleDark: '#2D1E7A',
  purpleMid: '#6E55D3',
  purpleLine: '#8C77E6',
  purpleSoft: '#EEE9FF',
  purpleOnDark: '#E7E1FF',
  ground: '#F6F4FC',
  card: '#FFFFFF',
  line: '#ECE8F8',
  lineStrong: '#DDD7F0',
  ink: '#1E1A33',
  inkSoft: '#3B3552',
  muted: '#5E5878',
  green: '#1F6B42',
  greenSoft: '#EEF8F2',
  greenLine: '#CDEBD8',
};

// One colour pair per child, assigned in order.
export const childPalette = [
  { bg: '#FFE3D6', fg: '#A3401A' },
  { bg: '#DDF3E6', fg: '#1F7A4A' },
  { bg: '#DCE8FF', fg: '#2552B8' },
  { bg: '#F1E4FF', fg: '#7A2FB8' },
];

export const tilePalette = childPalette;

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

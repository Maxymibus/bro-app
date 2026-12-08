import { router } from 'expo-router';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '../state/AppContext';
import { colors, font } from '../theme';
import { Icon } from './Icon';

export function T({ style, children, weight = 'regular', ...rest }: { style?: TextStyle | TextStyle[]; children: ReactNode; weight?: keyof typeof font; numberOfLines?: number }) {
  return (
    <Text style={[{ fontFamily: font[weight], color: colors.ink }, style as TextStyle]} {...rest}>
      {children}
    </Text>
  );
}

// Purple header with rounded bottom corners. With onBack it shows a back button.
export function Header({ title, subtitle, back, right, children }: { title: string; subtitle?: string; back?: boolean; right?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.header, { paddingTop: insets.top + 14 }]}>
      <View style={s.headerRow}>
        {back && (
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.back()} style={s.backBtn}>
            <Icon name="back" color="#FFFFFF" width={2.4} size={20} />
          </Pressable>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <T weight="extrabold" style={{ color: '#FFFFFF', fontSize: back ? 18 : 24 }} numberOfLines={2}>
            {title}
          </T>
          {subtitle ? <T style={{ color: colors.purpleOnDark, fontSize: 13 }}>{subtitle}</T> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

// "All children / Olena / Maksym" filter shown on Home, Messages and Schedule.
export function ChildChips() {
  const { children, childFilter, setChildFilter } = useApp();
  if (children.length < 2) return null;
  const items = [{ id: 'all', label: 'All children' }, ...children.map((c) => ({ id: c.id, label: c.name }))];
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((it) => {
        const on = childFilter === it.id;
        return (
          <Pressable
            key={it.id}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => setChildFilter(it.id)}
            style={[s.chip, on ? { backgroundColor: '#FFFFFF', borderColor: '#FFFFFF' } : null]}
          >
            <T weight={on ? 'bold' : 'semibold'} style={{ fontSize: 13, color: on ? colors.purpleDark : '#FFFFFF' }}>
              {it.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChildTag({ childId }: { childId: string }) {
  const { children, colorFor } = useApp();
  const child = children.find((c) => c.id === childId);
  if (!child) return null;
  const c = colorFor(childId);
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <T weight="bold" style={{ fontSize: 11.5, color: c.fg }}>
        {child.name}
      </T>
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Button({ label, onPress, kind = 'primary', icon, disabled }: { label: string; onPress: () => void; kind?: 'primary' | 'dark' | 'ghost'; icon?: ReactNode; disabled?: boolean }) {
  const bg = kind === 'primary' ? colors.purple : kind === 'dark' ? colors.ink : '#FFFFFF';
  const fg = kind === 'ghost' ? colors.purpleDark : '#FFFFFF';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, kind === 'ghost' && { borderWidth: 1, borderColor: colors.lineStrong }]}
    >
      {icon}
      <T weight="bold" style={{ color: fg, fontSize: 15.5 }}>
        {label}
      </T>
    </Pressable>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <T weight="bold" style={{ fontSize: 12, color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.6 }}>
      {children}
    </T>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: colors.purple, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, paddingHorizontal: 20, paddingBottom: 20, gap: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.purpleMid, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 36, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1, borderColor: colors.purpleLine, justifyContent: 'center' },
  card: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14 },
  btn: { height: 52, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 16 },
});

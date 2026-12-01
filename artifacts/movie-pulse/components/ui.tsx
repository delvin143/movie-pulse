import React, { useRef } from 'react';
import {
  Alert,
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { KeyboardAwareScrollViewCompat } from '@/components/KeyboardAwareScrollViewCompat';

export type IconName = React.ComponentProps<typeof Feather>['name'];

export const F = {
  r: 'Inter_400Regular',
  m: 'Inter_500Medium',
  s: 'Inter_600SemiBold',
  b: 'Inter_700Bold',
} as const;

export function tap() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => undefined);
}

/** Tab-level scroll screen with a custom large header. */
export function Screen({
  eyebrow,
  title,
  right,
  children,
  tab = true,
  header = true,
}: {
  eyebrow?: string;
  title?: string;
  right?: React.ReactNode;
  children: React.ReactNode;
  tab?: boolean;
  header?: boolean;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const top = header ? (Platform.OS === 'web' ? 67 : insets.top) + 12 : 16;
  const bottom = tab ? (Platform.OS === 'web' ? 84 : 70) + insets.bottom + 24 : (Platform.OS === 'web' ? 34 : insets.bottom) + 32;
  return (
    <KeyboardAwareScrollViewCompat
      bottomOffset={24}
      style={{ flex: 1, backgroundColor: c.background }}
      contentContainerStyle={{ paddingTop: top, paddingBottom: bottom, paddingHorizontal: 18 }}
      keyboardShouldPersistTaps="handled"
      contentInsetAdjustmentBehavior="never"
    >
      {header && (title || eyebrow) ? (
        <View style={s.headRow}>
          <View style={{ flex: 1 }}>
            {eyebrow ? <Text style={[s.eyebrow, { color: c.primary }]}>{eyebrow}</Text> : null}
            {title ? <Text style={[s.title, { color: c.foreground }]}>{title}</Text> : null}
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </KeyboardAwareScrollViewCompat>
  );
}

export function Card({ children, style, tone }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; tone?: 'amber' | 'teal' | 'red' }) {
  const c = useColors();
  const bg = tone === 'amber' ? c.amberSoft : tone === 'teal' ? c.tealSoft : tone === 'red' ? c.redSoft : c.card;
  const bd = tone === 'amber' ? 'rgba(242,169,59,0.35)' : tone === 'teal' ? 'rgba(95,196,184,0.35)' : tone === 'red' ? 'rgba(229,83,75,0.35)' : c.border;
  return <View style={[{ backgroundColor: bg, borderColor: bd, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: c.radius, padding: 16 }, style]}>{children}</View>;
}

export function PressScale({ children, onPress, style, disabled, testID }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; testID?: string }) {
  const v = useRef(new Animated.Value(1)).current;
  const to = (n: number) => Animated.spring(v, { toValue: n, useNativeDriver: Platform.OS !== 'web', speed: 40, bounciness: 6 }).start();
  return (
    <Pressable testID={testID} disabled={disabled} onPressIn={() => to(0.97)} onPressOut={() => to(1)} onPress={() => { tap(); onPress?.(); }}>
      <Animated.View style={[style, { transform: [{ scale: v }], opacity: disabled ? 0.45 : 1 }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function Button({
  label,
  icon,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  style,
  small,
  testID,
}: {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  variant?: 'primary' | 'ghost' | 'danger' | 'teal';
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  small?: boolean;
  testID?: string;
}) {
  const c = useColors();
  const bg = variant === 'primary' ? c.primary : variant === 'teal' ? c.accent : variant === 'danger' ? c.redSoft : c.secondary;
  const fg = variant === 'primary' ? c.primaryForeground : variant === 'teal' ? c.accentForeground : variant === 'danger' ? c.destructive : c.foreground;
  return (
    <PressScale testID={testID} disabled={disabled || loading} onPress={onPress} style={[s.btn, small && s.btnSmall, { backgroundColor: bg, borderRadius: c.radius - 2 }, style]}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : icon ? <Feather name={icon} size={small ? 14 : 16} color={fg} /> : null}
      <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{label}</Text>
    </PressScale>
  );
}

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  const c = useColors();
  return (
    <PressScale onPress={onPress} style={[s.chip, { backgroundColor: active ? c.primary : c.muted, borderColor: active ? c.primary : c.border }]}>
      {icon ? <Feather name={icon} size={13} color={active ? c.primaryForeground : c.mutedForeground} /> : null}
      <Text style={[s.chipText, { color: active ? c.primaryForeground : c.secondaryForeground }]}>{label}</Text>
    </PressScale>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void }) {
  const c = useColors();
  return (
    <View style={[s.seg, { backgroundColor: c.muted, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => { tap(); onChange(o.value); }} style={[s.segItem, on && { backgroundColor: c.elevated, borderColor: 'rgba(242,169,59,0.4)' }]}>
            <Text style={[s.segText, { color: on ? c.primary : c.mutedForeground }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ label, tone = 'muted', icon }: { label: string; tone?: 'muted' | 'amber' | 'teal' | 'red'; icon?: IconName }) {
  const c = useColors();
  const map = {
    muted: [c.secondary, c.mutedForeground],
    amber: [c.amberSoft, c.primary],
    teal: [c.tealSoft, c.accent],
    red: [c.redSoft, c.destructive],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      {icon ? <Feather name={icon} size={11} color={fg} /> : null}
      <Text style={[s.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function SectionLabel({ children, right }: { children: string; right?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={s.secRow}>
      <Text style={[s.sec, { color: c.mutedForeground }]}>{children}</Text>
      {right}
    </View>
  );
}

export function Body({ children, style, muted }: { children: React.ReactNode; style?: StyleProp<TextStyle>; muted?: boolean }) {
  const c = useColors();
  return <Text style={[{ fontFamily: F.r, fontSize: 14, lineHeight: 21, color: muted ? c.mutedForeground : c.secondaryForeground }, style]}>{children}</Text>;
}

export function H({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[{ fontFamily: F.s, fontSize: 16, color: c.foreground, letterSpacing: -0.2 }, style]}>{children}</Text>;
}

export function Empty({ icon, title, body, action }: { icon: IconName; title: string; body: string; action?: React.ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.empty, { borderColor: c.border }]}>
      <View style={[s.emptyIcon, { backgroundColor: c.amberSoft }]}>
        <Feather name={icon} size={22} color={c.primary} />
      </View>
      <Text style={[s.emptyTitle, { color: c.foreground }]}>{title}</Text>
      <Body muted style={{ textAlign: 'center', marginBottom: action ? 16 : 0 }}>{body}</Body>
      {action}
    </View>
  );
}

export function Row({ icon, label, sub, onPress, right, tone }: { icon: IconName; label: string; sub?: string; onPress?: () => void; right?: React.ReactNode; tone?: 'red' }) {
  const c = useColors();
  return (
    <PressScale onPress={onPress} disabled={!onPress && !right} style={[s.row, { borderColor: c.border }]}>
      <View style={[s.rowIcon, { backgroundColor: tone === 'red' ? c.redSoft : c.secondary }]}>
        <Feather name={icon} size={16} color={tone === 'red' ? c.destructive : c.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[s.rowLabel, { color: tone === 'red' ? c.destructive : c.foreground }]}>{label}</Text>
        {sub ? <Text style={[s.rowSub, { color: c.mutedForeground }]}>{sub}</Text> : null}
      </View>
      {right ?? (onPress ? <Feather name="chevron-right" size={18} color={c.mutedForeground} /> : null)}
    </PressScale>
  );
}

export function Skeleton({ h = 72 }: { h?: number }) {
  const c = useColors();
  const v = useRef(new Animated.Value(0.4)).current;
  React.useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(v, { toValue: 0.4, duration: 700, useNativeDriver: Platform.OS !== 'web' }),
    ]));
    a.start();
    return () => a.stop();
  }, [v]);
  return <Animated.View style={{ height: h, borderRadius: 14, backgroundColor: c.card, opacity: v, marginBottom: 10 }} />;
}

/** Pulse mark: a waveform glyph used in headers. */
export function PulseMark() {
  const c = useColors();
  const bars = [6, 14, 9, 20, 11, 16, 7];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, height: 22 }}>
      {bars.map((h, i) => (
        <View key={i} style={{ width: 3, height: h, borderRadius: 2, backgroundColor: i === 3 ? c.primary : c.border }} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  headRow: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 20, gap: 12 },
  eyebrow: { fontFamily: F.s, fontSize: 11, letterSpacing: 2, textTransform: 'uppercase', marginBottom: 6 },
  title: { fontFamily: F.b, fontSize: 30, letterSpacing: -1 },
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 18 },
  btnSmall: { paddingVertical: 9, paddingHorizontal: 12 },
  btnText: { fontFamily: F.s, fontSize: 15 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 13, borderRadius: 999, borderWidth: 1 },
  chipText: { fontFamily: F.m, fontSize: 13 },
  seg: { flexDirection: 'row', borderRadius: 12, padding: 3, borderWidth: 1 },
  segItem: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: 9, borderWidth: 1, borderColor: 'transparent' },
  segText: { fontFamily: F.s, fontSize: 13 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, alignSelf: 'flex-start' },
  badgeText: { fontFamily: F.s, fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase' },
  secRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 26, marginBottom: 10 },
  sec: { fontFamily: F.s, fontSize: 11, letterSpacing: 1.6, textTransform: 'uppercase' },
  empty: { alignItems: 'center', padding: 28, borderWidth: 1, borderStyle: 'dashed', borderRadius: 18 },
  emptyIcon: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyTitle: { fontFamily: F.s, fontSize: 17, marginBottom: 6, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, borderBottomWidth: StyleSheet.hairlineWidth },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  rowLabel: { fontFamily: F.m, fontSize: 15 },
  rowSub: { fontFamily: F.r, fontSize: 12.5, marginTop: 2 },
});

export function confirm(title: string, msg: string, onYes: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${msg}`)) onYes();
    return;
  }
  Alert.alert(title, msg, [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: onYes }]);
}

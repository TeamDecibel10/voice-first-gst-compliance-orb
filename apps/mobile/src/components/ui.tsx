import React, { useEffect } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, FadeIn, useAnimatedStyle, useSharedValue, withSpring, withTiming, Easing } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, font, radius, shadow, space } from '@/theme';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 22, color = colors.ink, style }: { name: IconName; size?: number; color?: string; style?: StyleProp<TextStyle> }) =>
  <Ionicons name={name} size={size} color={color} style={style as any} />;

export const tap = () => { if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
export const success = () => { if (Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); };

/* ── Text ─────────────────────────────────────────────── */
type Variant = 'display' | 'title' | 'h2' | 'h3' | 'body' | 'small' | 'tiny' | 'label';
const V: Record<Variant, TextStyle> = {
  display: { fontSize: 32, lineHeight: 38, fontWeight: '800', letterSpacing: -0.8 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.4 },
  h2: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.2 },
  h3: { fontSize: 15, lineHeight: 21, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  small: { fontSize: 12.5, lineHeight: 17, fontWeight: '500' },
  tiny: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
  label: { fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
};
export function Txt({ v = 'body', color = colors.ink, style, children, ...rest }: { v?: Variant; color?: string; style?: StyleProp<TextStyle>; children?: React.ReactNode; numberOfLines?: number; selectable?: boolean; adjustsFontSizeToFit?: boolean; minimumFontScale?: number }) {
  return <Text {...rest} style={[{ fontFamily: font.family }, V[v], { color }, style]}>{children}</Text>;
}

/* ── Pressable with tactile scale ─────────────────────── */
export function Press({ children, onPress, style, disabled, scale = 0.96, haptic = true, hitSlop, testID }: { children: React.ReactNode; onPress?: () => void; style?: StyleProp<ViewStyle>; disabled?: boolean; scale?: number; haptic?: boolean; hitSlop?: number; testID?: string }) {
  return (
    <Pressable testID={testID} disabled={disabled} hitSlop={hitSlop}
      onPress={() => { if (haptic) tap(); onPress?.(); }}
      style={({ pressed }) => [
        style,
        disabled && { opacity: 0.5 },
        pressed && !disabled && { transform: [{ scale }], opacity: 0.92 },
      ]}>
      {children}
    </Pressable>
  );
}

/* ── Entrance animation wrapper ───────────────────────── */
export const Enter = ({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <Animated.View entering={FadeInDown.delay(Math.min(i, 10) * 45).duration(380).easing(Easing.out(Easing.cubic))} style={style}>{children}</Animated.View>;
export const Fade = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) =>
  <Animated.View entering={FadeIn.duration(260)} style={style}>{children}</Animated.View>;

/* ── Button ───────────────────────────────────────────── */
export function Button({ title, onPress, kind = 'primary', icon, loading, disabled, style, small }: { title: string; onPress?: () => void; kind?: 'primary' | 'yellow' | 'outline' | 'ghost' | 'danger' | 'dark'; icon?: IconName; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const map = {
    primary: { bg: colors.green, fg: '#fff', bd: colors.green },
    yellow: { bg: colors.navy, fg: '#fff', bd: colors.navy },
    outline: { bg: '#fff', fg: colors.green, bd: colors.green },
    ghost: { bg: 'transparent', fg: colors.ink, bd: 'transparent' },
    danger: { bg: colors.redSoft, fg: colors.red, bd: colors.redSoft },
    dark: { bg: colors.navyMid, fg: '#fff', bd: colors.navyMid },
  }[kind];
  return (
    <Press onPress={onPress} disabled={disabled || loading}
      style={[{ backgroundColor: map.bg, borderColor: map.bd, borderWidth: 1.5, borderRadius: radius.lg, height: small ? 40 : 52, paddingHorizontal: small ? 14 : 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, style]}>
      {loading ? <ActivityIndicator color={map.fg} /> : <>
        {icon && <Icon name={icon} size={small ? 17 : 20} color={map.fg} />}
        <Txt v={small ? 'small' : 'h3'} color={map.fg} style={{ fontWeight: '700' }}>{title}</Txt></>}
    </Press>
  );
}

export const Card = ({ children, style, onPress }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) => {
  const st = [{ backgroundColor: colors.card, borderRadius: radius.lg, padding: space.lg, borderWidth: 1, borderColor: '#EEF2F6', ...shadow }, style];
  return onPress ? <Press onPress={onPress} scale={0.98} style={st}>{children}</Press> : <View style={st}>{children}</View>;
};

export function Chip({ label, active, onPress, icon }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName }) {
  return (
    <Press onPress={onPress} scale={0.93} style={{ paddingHorizontal: 14, height: 36, borderRadius: radius.pill, backgroundColor: active ? colors.ink : '#fff', borderWidth: 1, borderColor: active ? colors.ink : colors.border, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      {icon && <Icon name={icon} size={15} color={active ? '#fff' : colors.muted} />}
      <Txt v="small" color={active ? '#fff' : colors.text} style={{ fontWeight: '700' }}>{label}</Txt>
    </Press>
  );
}

export function Badge({ label, tone = 'gray' }: { label: string; tone?: 'green' | 'red' | 'orange' | 'blue' | 'gray' | 'yellow' | 'purple' }) {
  const m = { green: [colors.greenSoft, colors.greenDark], red: [colors.redSoft, colors.red], orange: [colors.orangeSoft, '#C2410C'], blue: [colors.blueSoft, colors.blue], gray: ['#F1F5F9', colors.muted], yellow: [colors.navySoft, colors.navy], purple: [colors.purpleSoft, colors.purple] }[tone];
  return <View style={{ backgroundColor: m[0], paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.sm, alignSelf: 'flex-start' }}><Txt v="tiny" color={m[1]}>{label}</Txt></View>;
}

export function Field({ label, error, prefix, suffix, style, ...p }: TextInputProps & { label?: string; error?: string; prefix?: string; suffix?: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const [focus, setFocus] = React.useState(false);
  return (
    <View style={[{ gap: 6 }, style]}>
      {label && <Txt v="small" color={colors.muted} style={{ fontWeight: '700' }}>{label}</Txt>}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: radius.md, borderWidth: 1.5, borderColor: error ? colors.red : focus ? colors.green : colors.border, paddingHorizontal: 14, height: p.multiline ? undefined : 50, minHeight: 50 }}>
        {prefix && <Txt v="body" color={colors.muted} style={{ marginRight: 6 }}>{prefix}</Txt>}
        <TextInput {...p} onFocus={(e) => { setFocus(true); p.onFocus?.(e); }} onBlur={(e) => { setFocus(false); p.onBlur?.(e); }}
          placeholderTextColor={colors.faint}
          style={[{ flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink, paddingVertical: 10, fontFamily: font.family }, Platform.OS === 'web' ? ({ outlineStyle: 'none' } as any) : null]} />
        {suffix}
      </View>
      {error ? <Txt v="tiny" color={colors.red}>{error}</Txt> : null}
    </View>
  );
}

export function Segmented<T extends string>({ options, value, onChange }: { options: { label: string; value: T }[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={{ flexDirection: 'row', backgroundColor: '#EDEEF2', borderRadius: radius.md, padding: 3 }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Press key={o.value} onPress={() => onChange(o.value)} scale={0.97} style={{ flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md - 3, backgroundColor: on ? '#fff' : 'transparent', ...(on ? shadow : {}) }}>
            <Txt v="small" color={on ? colors.ink : colors.muted} style={{ fontWeight: '700' }}>{o.label}</Txt>
          </Press>
        );
      })}
    </View>
  );
}

/* ── Layout ───────────────────────────────────────────── */
export function Screen({ children, scroll = true, style, pad = true, bottomPad = 24, header }: { children: React.ReactNode; scroll?: boolean; style?: StyleProp<ViewStyle>; pad?: boolean; bottomPad?: number; header?: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {header}
      {scroll ? (
        <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={[{ padding: pad ? space.lg : 0, paddingBottom: bottomPad + insets.bottom, gap: space.lg }, style]}>{children}</ScrollView>
      ) : <View style={[{ flex: 1 }, style]}>{children}</View>}
    </View>
  );
}

export function Header({ title, subtitle, right, back = true, yellow = true }: { title: string; subtitle?: string; right?: React.ReactNode; back?: boolean; yellow?: boolean }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ backgroundColor: yellow ? colors.navy : '#fff', paddingTop: insets.top + 8, paddingBottom: 14, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {back && (
        <Press onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/home'))} style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: yellow ? 'rgba(255,255,255,0.12)' : '#F1F5F9', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="arrow-back" size={20} color={yellow ? '#fff' : colors.ink} />
        </Press>
      )}
      <View style={{ flex: 1 }}>
        <Txt v="h2" color={yellow ? '#fff' : colors.ink} numberOfLines={1}>{title}</Txt>
        {subtitle ? <Txt v="small" color={yellow ? colors.slate : colors.muted} numberOfLines={1}>{subtitle}</Txt> : null}
      </View>
      {right}
    </View>
  );
}

export const Section = ({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
    <Txt v="h2">{title}</Txt>
    {action ? <Press onPress={onAction} hitSlop={8}><Txt v="small" color={colors.green} style={{ fontWeight: '800' }}>{action}</Txt></Press> : null}
  </View>
);

export function Empty({ icon = 'file-tray-outline', title, hint }: { icon?: IconName; title: string; hint?: string }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.navySoft, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={28} color={colors.navy} /></View>
      <Txt v="h3">{title}</Txt>
      {hint ? <Txt v="small" color={colors.muted} style={{ textAlign: 'center' }}>{hint}</Txt> : null}
    </View>
  );
}

export const Divider = () => <View style={{ height: 1, backgroundColor: colors.border }} />;

export function Row({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
      <Txt v="body" color={colors.muted} style={[{ flexShrink: 1 }, bold ? { fontWeight: '800', color: colors.ink } : undefined]}>{label}</Txt>
      <Txt v="body" color={color ?? colors.ink} style={{ fontWeight: bold ? '800' : '700', flexShrink: 1, textAlign: 'right' }}>{value}</Txt>
    </View>
  );
}

/* ── Simple bar chart (pure Views, animated) ──────────── */
export function Bars({ data, height = 120, colorA = colors.green, colorB = colors.navyMid, labelFmt }: { data: { label: string; a: number; b?: number }[]; height?: number; colorA?: string; colorB?: string; labelFmt?: (n: number) => string }) {
  const max = Math.max(1, ...data.flatMap((d) => [d.a, d.b ?? 0]));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: height + 24, gap: 4, overflow: 'hidden' }}>
      {data.map((d, i) => (
        <View key={d.label + i} style={{ flex: 1, minWidth: 0, alignItems: 'center', gap: 4 }}>
          <View style={{ height, justifyContent: 'flex-end', flexDirection: 'row', gap: 2, alignItems: 'flex-end' }}>
            <Bar h={(d.a / max) * height} color={colorA} delay={i * 40} />
            {d.b !== undefined && <Bar h={(d.b / max) * height} color={colorB} delay={i * 40 + 60} />}
          </View>
          <Txt v="tiny" color={colors.faint} numberOfLines={1}>{d.label}</Txt>
        </View>
      ))}
    </View>
  );
}
function Bar({ h, color, delay }: { h: number; color: string; delay: number }) {
  const v = useSharedValue(0);
  useEffect(() => { v.value = withTiming(h, { duration: 600 + delay, easing: Easing.out(Easing.cubic) }); }, [h]);
  const st = useAnimatedStyle(() => ({ height: Math.max(v.value, 3) }));
  return <Animated.View style={[{ width: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4, backgroundColor: color }, st]} />;
}

export const Pulse = ({ active, color = colors.green, size = 96, children }: { active: boolean; color?: string; size?: number; children?: React.ReactNode }) => {
  const s = useSharedValue(1);
  useEffect(() => { s.value = active ? withTiming(1.5, { duration: 1100, easing: Easing.out(Easing.quad) }) : withTiming(1); if (active) { const id = setInterval(() => { s.value = 1; s.value = withTiming(1.5, { duration: 1100, easing: Easing.out(Easing.quad) }); }, 1200); return () => clearInterval(id); } }, [active]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: s.value }], opacity: active ? 1.5 - s.value : 0 }));
  return (
    <View style={{ width: size * 1.6, height: size * 1.6, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, backgroundColor: color, opacity: 0.35 }, ring]} />
      {children}
    </View>
  );
};

export const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' } });

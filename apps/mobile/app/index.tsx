import React, { useRef, useState } from 'react';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeIn, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, Press, Txt, type IconName } from '@/components/ui';
import { BoloMiniOrb } from '@/components/BoloOrb';
import { colors, radius } from '@/theme';
import { useAppConfig } from '@/config/AppConfig';
import { useAuth } from '@/store/Auth';

const SLIDES: { icon: IconName; tint: string; title: string; body: string; chips: string[] }[] = [
  { icon: 'mic', tint: colors.green, title: 'Just say it.\nWe’ll record it.', body: 'Speak naturally — “sold 2 boAt Airdopes to Ramesh on UPI” — then review and confirm. Forms are always one tap away.', chips: ['Sales', 'Purchases', 'Expenses'] },
  { icon: 'cube', tint: colors.orange, title: 'Stock that never\nsurprises you.', body: 'Every sale and purchase updates inventory automatically. Get low-stock alerts and ask “how many power banks do we have?”', chips: ['Live stock', 'Reorder alerts', 'Item history'] },
  { icon: 'document-text', tint: colors.blue, title: 'GST filing,\nsimplified.', body: 'Link your GSTIN, see output tax vs. input credit, get reminders and walk through GSTR-1 and GSTR-3B by voice.', chips: ['GSTIN link', 'GSTR-1 / 3B', 'Reminders'] },
];

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const cfg = useAppConfig();
  const { supabaseEnabled, enterDemo } = useAuth();
  const [w, setW] = useState(0);
  const [idx, setIdx] = useState(0);
  const ref = useRef<any>(null);
  const onLayout = (e: LayoutChangeEvent) => setW(e.nativeEvent.layout.width);

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy }}>
      <View style={{ paddingTop: insets.top + 18, paddingHorizontal: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Animated.View entering={FadeIn.duration(500)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <BoloMiniOrb size={38} />
          <Txt v="title" color="#fff" style={{ letterSpacing: -1 }}>bolo<Txt v="title" color={colors.greenBright}>GST</Txt></Txt>
        </Animated.View>
        {cfg.showHandshake && (
          <Press onPress={() => router.push('/handshake')} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.12)' }}>
            <Icon name="pulse" size={15} color="#fff" /><Txt v="small" color="#fff" style={{ fontWeight: '800' }}>Handshake</Txt>
          </Press>
        )}
      </View>

      <View style={{ flex: 1 }} onLayout={onLayout}>
        {w > 0 && (
          <ScrollView ref={ref} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16}
            onScroll={(e) => setIdx(Math.round(e.nativeEvent.contentOffset.x / w))} style={{ flex: 1 }}>
            {SLIDES.map((s, i) => (
              <View key={i} style={{ width: w, paddingHorizontal: 24, paddingVertical: 12, justifyContent: 'center', gap: 16 }}>
                <Animated.View entering={FadeInDown.delay(100).springify().damping(16)} style={{ alignSelf: 'flex-start' }}>
                  <View style={{ width: 96, height: 96, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-6deg' }] }}>
                    <View style={{ width: 68, height: 68, borderRadius: 22, backgroundColor: s.tint, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={s.icon} size={36} color="#fff" />
                    </View>
                  </View>
                </Animated.View>
                <Animated.View entering={FadeInDown.delay(200).duration(450)}>
                  <Txt v="display" color="#fff">{s.title}</Txt>
                </Animated.View>
                <Animated.View entering={FadeInDown.delay(300).duration(450)} style={{ gap: 14 }}>
                  <Txt v="body" color="#CBD5E1" style={{ fontSize: 15, lineHeight: 22 }}>{s.body}</Txt>
                  <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                    {s.chips.map((c) => (
                      <View key={c} style={{ backgroundColor: 'rgba(255,255,255,0.12)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.pill }}><Txt v="small" color="#fff" style={{ fontWeight: '700' }}>{c}</Txt></View>
                    ))}
                  </View>
                </Animated.View>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={{ backgroundColor: '#fff', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 24, paddingTop: 18, paddingBottom: insets.bottom + 20, gap: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 2 }}>
          {SLIDES.map((_, i) => <Dot key={i} on={i === idx} onPress={() => ref.current?.scrollTo({ x: i * w, animated: true })} />)}
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title="Login" kind="primary" icon="log-in-outline" disabled={!supabaseEnabled} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/auth', params: { mode: 'login' } })} />
          <Button title="Sign up" kind="outline" icon="person-add-outline" disabled={!supabaseEnabled} style={{ flex: 1 }} onPress={() => router.push({ pathname: '/auth', params: { mode: 'signup' } })} />
        </View>
        {!supabaseEnabled && !cfg.loading && (
          <Txt v="tiny" color={colors.muted} style={{ textAlign: 'center' }}>Login & Sign up need secrets — demo mode works without it.</Txt>
        )}
        <Button title="Let’s Continue Demo" kind="yellow" icon="rocket-outline" onPress={enterDemo} />
        <Txt v="tiny" color={colors.faint} style={{ textAlign: 'center' }}>Opens “Decibel Electronics” — a fully populated demo store</Txt>
      </View>
    </View>
  );
}

function Dot({ on, onPress }: { on: boolean; onPress: () => void }) {
  const st = useAnimatedStyle(() => ({ width: withSpring(on ? 22 : 7, { damping: 15 }), backgroundColor: on ? colors.green : '#D8DADF' }));
  return <Press onPress={onPress} hitSlop={8} haptic={false}><Animated.View style={[{ height: 7, borderRadius: 4 }, st]} /></Press>;
}

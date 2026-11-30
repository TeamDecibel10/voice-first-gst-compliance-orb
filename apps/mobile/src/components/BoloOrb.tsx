import React, { useEffect, useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing, cancelAnimation, interpolateColor, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue,
} from 'react-native-reanimated';
import { Icon, Press, Txt } from './ui';

export type OrbMode = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

const BARS = 27;

function Bar({ i, time, lv, specOp, errProg, maxH, w }: {
  i: number; time: SharedValue<number>; lv: SharedValue<number>; specOp: SharedValue<number>; errProg: SharedValue<number>; maxH: number; w: number;
}) {
  const st = useAnimatedStyle(() => {
    const x = (i - (BARS - 1) / 2) / ((BARS - 1) / 2);
    const env = Math.pow(1 - Math.abs(x), 1.3) * 0.9 + 0.1;
    const k = 1 + (i % 3);
    const p1 = time.value * Math.PI * 2 * k + i * 0.9;
    const p2 = time.value * Math.PI * 2 * (k + 1) + i * 1.7;
    const v = (Math.sin(p1) * 0.6 + Math.sin(p2) * 0.4) * 0.5 + 0.5;
    const live = 0.14 + 0.86 * Math.sqrt(Math.max(0, Math.min(1, lv.value)));
    const h = Math.max(w, maxH * env * (0.14 + 0.86 * v) * live);
    return {
      height: h,
      opacity: specOp.value * (0.5 + env * 0.5),
      backgroundColor: interpolateColor(errProg.value, [0, 1], ['#5EEAD4', '#FDA4AF']),
    };
  });
  return <Animated.View style={[{ width: w, borderRadius: w / 2 }, st]} />;
}

/**
 * Fluid Jarvis / Siri orb:
 * - Idle / Thinking / Error: smooth multi-lobe Siri gradient color shift
 * - Listening / Speaking: crossfades cleanly into a large 27-bar live audio spectrum
 * - Size (`compact`) and color (`error`) transitions animate fluidly on the UI thread
 */
export function BoloOrb({ mode, size = 210, compact = false, onPress, level, live }: {
  mode: OrbMode; size?: number; compact?: boolean; onPress?: () => void; level?: SharedValue<number>; live?: boolean;
}) {
  const isSpectrum = mode === 'listening' || mode === 'speaking';
  const isError = mode === 'error';
  const isThinking = mode === 'thinking';
  const isIdle = mode === 'idle';

  const time = useSharedValue(0);
  const rot1 = useSharedValue(0);
  const rot2 = useSharedValue(0);
  const rotDots = useSharedValue(0);
  const ring = useSharedValue(0);
  const breathe = useSharedValue(1);

  const errProg = useSharedValue(isError ? 1 : 0);
  const specOp = useSharedValue(isSpectrum ? 1 : 0);
  const siriOp = useSharedValue(isSpectrum ? 0.35 : 1);
  const micOp = useSharedValue(isIdle ? 1 : 0);
  const cScale = useSharedValue(compact ? 0.68 : 1);
  const cHeight = useSharedValue(compact ? size * 0.96 : size * 1.38);
  const ringAmp = useSharedValue(isSpectrum ? 0.85 : isThinking ? 0.55 : 0.3);

  const fallbackLevel = useSharedValue(0);
  const lv = level ?? fallbackLevel;

  // Continuous background harmonic loops
  useEffect(() => {
    time.value = withRepeat(withTiming(1, { duration: 2200, easing: Easing.linear }), -1, false);
    rot1.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1, false);
    rot2.value = withRepeat(withTiming(-360, { duration: 13000, easing: Easing.linear }), -1, false);
    rotDots.value = withRepeat(withTiming(360, { duration: 28000, easing: Easing.linear }), -1, false);
    ring.value = withRepeat(withTiming(1, { duration: 2600, easing: Easing.out(Easing.quad) }), -1, false);
    breathe.value = withRepeat(withSequence(
      withTiming(1.035, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
      withTiming(0.985, { duration: 1800, easing: Easing.inOut(Easing.quad) }),
    ), -1, false);
    return () => { [time, rot1, rot2, rotDots, ring, breathe].forEach(cancelAnimation); };
  }, []);

  // Fluid color, mode & size transitions
  useEffect(() => {
    const ease = Easing.inOut(Easing.cubic);
    errProg.value = withTiming(isError ? 1 : 0, { duration: 480, easing: ease });
    specOp.value = withTiming(isSpectrum ? 1 : 0, { duration: 360, easing: ease });
    siriOp.value = withTiming(isSpectrum ? 0.32 : 1, { duration: 420, easing: ease });
    micOp.value = withTiming(isIdle ? 1 : 0, { duration: 300, easing: ease });
    ringAmp.value = withTiming(isSpectrum ? 0.85 : isThinking ? 0.6 : isError ? 0.2 : 0.35, { duration: 400 });
  }, [isError, isSpectrum, isThinking, isIdle, compact]);

  useEffect(() => {
    cScale.value = withSpring(compact ? 0.68 : 1, { damping: 18, stiffness: 150, mass: 0.9 });
    cHeight.value = withTiming(compact ? size * 0.96 : size * 1.38, { duration: 420, easing: Easing.out(Easing.cubic) });
  }, [compact, size]);

  const box = size * 1.46;
  const wrapStyle = useAnimatedStyle(() => ({ height: cHeight.value }));
  const scaleWrapStyle = useAnimatedStyle(() => ({ transform: [{ scale: cScale.value }] }));
  const sphereAnim = useAnimatedStyle(() => ({
    transform: [{ scale: breathe.value + (live ? lv.value * 0.04 : 0) }],
    borderColor: interpolateColor(errProg.value, [0, 1], ['rgba(94,234,212,0.85)', 'rgba(253,164,175,0.88)']),
  }));
  const haloAnim = useAnimatedStyle(() => ({
    borderColor: interpolateColor(errProg.value, [0, 1], ['rgba(45,212,191,0.34)', 'rgba(251,113,133,0.40)']),
  }));
  const r1 = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + ring.value * 0.34 }],
    opacity: (1 - ring.value) * ringAmp.value,
    borderColor: interpolateColor(errProg.value, [0, 1], ['rgba(45,212,191,0.6)', 'rgba(251,113,133,0.6)']),
  }));
  const r2 = useAnimatedStyle(() => {
    const t = (ring.value + 0.5) % 1;
    return {
      transform: [{ scale: 1 + t * 0.34 }],
      opacity: (1 - t) * ringAmp.value * 0.85,
      borderColor: interpolateColor(errProg.value, [0, 1], ['rgba(56,189,248,0.48)', 'rgba(244,63,94,0.48)']),
    };
  });
  const dotsAnim = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotDots.value}deg` }] }));
  const tealLayerOp = useAnimatedStyle(() => ({ opacity: 1 - errProg.value }));
  const roseLayerOp = useAnimatedStyle(() => ({ opacity: errProg.value }));
  const siriContainerOp = useAnimatedStyle(() => ({ opacity: siriOp.value }));
  const lobe1Anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot1.value}deg` }, { scale: 1.06 }] }));
  const lobe2Anim = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot2.value}deg` }, { scale: 1.02 }] }));
  const micBadgeAnim = useAnimatedStyle(() => ({ opacity: micOp.value }));

  const dotCount = 52;
  const dotR = size * 0.61;
  const dotEls = useMemo(() => Array.from({ length: dotCount }, (_, i) => {
    const a = (i / dotCount) * Math.PI * 2;
    const big = i % 7 === 0;
    return {
      key: i,
      left: box / 2 + Math.cos(a) * dotR - (big ? 2 : 1.25),
      top: box / 2 + Math.sin(a) * dotR - (big ? 2 : 1.25),
      size: big ? 4 : 2.5,
      alpha: big ? 0.78 : 0.36,
    };
  }), [box, dotR]);

  const barW = Math.max(4, size * 0.02);
  const barsWidth = size * 0.66;
  const glow = Platform.select({
    web: { boxShadow: isError ? '0 0 64px rgba(251,113,133,0.45)' : '0 0 64px rgba(45,212,191,0.42)' } as any,
    default: { shadowColor: isError ? '#FB7185' : '#2DD4BF', shadowOpacity: 0.75, shadowRadius: 30, shadowOffset: { width: 0, height: 0 }, elevation: 10 },
  });

  return (
    <Animated.View style={[{ width: box, alignItems: 'center', justifyContent: 'center' }, wrapStyle]}>
      <Animated.View style={[{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }, scaleWrapStyle]}>
        <Press onPress={onPress} scale={0.96} haptic style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }} testID="mic-button">
          {/* Expanding pulse rings */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1.5 }, r1]} />
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1 }, r2]} />

          {/* Rotating dotted orbit (crossfaded teal ↔ rose) */}
          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: box, height: box }, dotsAnim]}>
            <Animated.View style={[StyleSheet.absoluteFill, tealLayerOp]}>
              {dotEls.map((d) => <View key={`t${d.key}`} style={{ position: 'absolute', left: d.left, top: d.top, width: d.size, height: d.size, borderRadius: 3, backgroundColor: `rgba(45,212,191,${d.alpha})` }} />)}
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, roseLayerOp]}>
              {dotEls.map((d) => <View key={`r${d.key}`} style={{ position: 'absolute', left: d.left, top: d.top, width: d.size, height: d.size, borderRadius: 3, backgroundColor: `rgba(251,113,133,${d.alpha})` }} />)}
            </Animated.View>
          </Animated.View>

          <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size * 1.12, height: size * 1.12, borderRadius: size, borderWidth: 1 }, haloAnim]} />

          {/* Main glass orb */}
          <Animated.View pointerEvents="none" style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: 2, overflow: 'hidden', backgroundColor: '#041C22' }, glow, sphereAnim]}>
            {/* Teal base gradient */}
            <Animated.View style={[StyleSheet.absoluteFill, tealLayerOp]}>
              <LinearGradient colors={['rgba(13,148,136,0.42)', 'rgba(4,28,36,0.94)', 'rgba(14,165,233,0.30)']} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
            {/* Rose error gradient (smoothly crossfaded) */}
            <Animated.View style={[StyleSheet.absoluteFill, roseLayerOp]}>
              <LinearGradient colors={['rgba(244,63,94,0.48)', 'rgba(46,7,18,0.95)', 'rgba(251,113,133,0.34)']} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
            </Animated.View>

            {/* Siri-style swirling multi-lobe gradient shift (prominent in idle / thinking / error) */}
            <Animated.View style={[StyleSheet.absoluteFill, siriContainerOp, { alignItems: 'center', justifyContent: 'center' }]}>
              <Animated.View style={[{ position: 'absolute', width: size * 1.1, height: size * 1.1, alignItems: 'center', justifyContent: 'center' }, lobe1Anim]}>
                <Animated.View style={[StyleSheet.absoluteFill, tealLayerOp]}>
                  <LinearGradient
                    colors={['rgba(45,212,191,0.58)', 'rgba(14,165,233,0.34)', 'rgba(99,102,241,0.22)', 'rgba(45,212,191,0)']}
                    start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.85 }}
                    style={{ position: 'absolute', top: size * 0.08, left: size * 0.04, width: size * 0.78, height: size * 0.62, borderRadius: size }}
                  />
                  <LinearGradient
                    colors={['rgba(94,234,212,0.52)', 'rgba(13,148,136,0.24)', 'rgba(14,165,233,0)']}
                    start={{ x: 1, y: 0 }} end={{ x: 0, y: 1 }}
                    style={{ position: 'absolute', bottom: size * 0.06, right: size * 0.06, width: size * 0.74, height: size * 0.56, borderRadius: size }}
                  />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, roseLayerOp]}>
                  <LinearGradient
                    colors={['rgba(251,113,133,0.62)', 'rgba(225,29,72,0.32)', 'rgba(251,113,133,0)']}
                    start={{ x: 0, y: 0.2 }} end={{ x: 1, y: 0.85 }}
                    style={{ position: 'absolute', top: size * 0.08, left: size * 0.06, width: size * 0.78, height: size * 0.62, borderRadius: size }}
                  />
                </Animated.View>
              </Animated.View>

              <Animated.View style={[{ position: 'absolute', width: size * 1.1, height: size * 1.1, alignItems: 'center', justifyContent: 'center' }, lobe2Anim]}>
                <Animated.View style={[StyleSheet.absoluteFill, tealLayerOp]}>
                  <LinearGradient
                    colors={['rgba(56,189,248,0.48)', 'rgba(45,212,191,0.35)', 'rgba(167,139,250,0.26)', 'rgba(56,189,248,0)']}
                    start={{ x: 0.2, y: 1 }} end={{ x: 0.8, y: 0 }}
                    style={{ position: 'absolute', top: size * 0.22, right: size * 0.04, width: size * 0.72, height: size * 0.72, borderRadius: size }}
                  />
                </Animated.View>
                <Animated.View style={[StyleSheet.absoluteFill, roseLayerOp]}>
                  <LinearGradient
                    colors={['rgba(253,164,175,0.46)', 'rgba(244,63,94,0.26)', 'rgba(244,63,94,0)']}
                    start={{ x: 0.2, y: 1 }} end={{ x: 0.8, y: 0 }}
                    style={{ position: 'absolute', bottom: size * 0.14, left: size * 0.08, width: size * 0.7, height: size * 0.68, borderRadius: size }}
                  />
                </Animated.View>
              </Animated.View>
            </Animated.View>

            {/* Subtle top glass specular highlight */}
            <View style={{ position: 'absolute', top: size * 0.05, alignSelf: 'center', width: size * 0.66, height: size * 0.26, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.09)' }} />

            {/* Subtle mic glyph centered inside orb when idle */}
            <Animated.View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }, micBadgeAnim]}>
              <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(94,234,212,0.35)', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="mic" size={24} color="#E6FFFA" />
              </View>
            </Animated.View>

            {/* Large 27-bar live audio spectrum (visible when listening or speaking) */}
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <View style={{ width: barsWidth, height: size * 0.56, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                {Array.from({ length: BARS }, (_, i) => (
                  <Bar key={i} i={i} time={time} lv={lv} specOp={specOp} errProg={errProg} maxH={size * 0.54} w={barW} />
                ))}
              </View>
            </View>
          </Animated.View>
        </Press>
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Compact animated Siri-gradient Bolo Orb used wherever a voice / Speak trigger appears in the app.
 * Replaces generic mic icons with Bolo's living signature orb.
 */
export function BoloMiniOrb({ size = 34, pulse = false }: { size?: number; pulse?: boolean }) {
  const rot1 = useSharedValue(0);
  const rot2 = useSharedValue(0);
  const breathe = useSharedValue(1);
  const ring = useSharedValue(0);

  useEffect(() => {
    rot1.value = withRepeat(withTiming(360, { duration: 6500, easing: Easing.linear }), -1, false);
    rot2.value = withRepeat(withTiming(-360, { duration: 9500, easing: Easing.linear }), -1, false);
    breathe.value = withRepeat(withSequence(
      withTiming(1.05, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
      withTiming(0.97, { duration: 1600, easing: Easing.inOut(Easing.quad) }),
    ), -1, false);
    if (pulse) {
      ring.value = withRepeat(withTiming(1, { duration: 2400, easing: Easing.out(Easing.quad) }), -1, false);
    }
    return () => { [rot1, rot2, breathe, ring].forEach(cancelAnimation); };
  }, [pulse]);

  const l1 = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot1.value}deg` }] }));
  const l2 = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot2.value}deg` }] }));
  const b = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const r = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + ring.value * 0.35 }],
    opacity: pulse ? (1 - ring.value) * 0.55 : 0,
  }));

  const glow = Platform.select({
    web: { boxShadow: `0 0 ${Math.round(size * 0.45)}px rgba(45,212,191,0.55)` } as any,
    default: { shadowColor: '#2DD4BF', shadowOpacity: 0.65, shadowRadius: Math.round(size * 0.28), shadowOffset: { width: 0, height: 2 }, elevation: 6 },
  });

  return (
    <View pointerEvents="none" style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {pulse ? (
        <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: 'rgba(45,212,191,0.7)' }, r]} />
      ) : null}
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, borderWidth: size >= 44 ? 2 : 1.5, borderColor: 'rgba(94,234,212,0.9)', overflow: 'hidden', backgroundColor: '#041C22' }, glow, b]}>
        <LinearGradient colors={['#0D9488', '#042028', '#0284C7']} start={{ x: 0.15, y: 0 }} end={{ x: 0.85, y: 1 }} style={StyleSheet.absoluteFill} />
        <Animated.View style={[StyleSheet.absoluteFill, l1]}>
          <LinearGradient
            colors={['rgba(94,234,212,0.88)', 'rgba(14,165,233,0.55)', 'rgba(99,102,241,0.35)', 'rgba(45,212,191,0)']}
            start={{ x: 0, y: 0.15 }} end={{ x: 1, y: 0.85 }}
            style={{ position: 'absolute', top: size * 0.04, left: size * 0.02, width: size * 0.86, height: size * 0.72, borderRadius: size }}
          />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, l2]}>
          <LinearGradient
            colors={['rgba(56,189,248,0.75)', 'rgba(45,212,191,0.65)', 'rgba(167,139,250,0.45)', 'rgba(56,189,248,0)']}
            start={{ x: 0.2, y: 1 }} end={{ x: 0.8, y: 0 }}
            style={{ position: 'absolute', bottom: size * 0.02, right: size * 0.02, width: size * 0.82, height: size * 0.76, borderRadius: size }}
          />
        </Animated.View>
        <View style={{ position: 'absolute', top: size * 0.07, alignSelf: 'center', width: size * 0.62, height: size * 0.26, borderRadius: size, backgroundColor: 'rgba(255,255,255,0.20)' }} />
        <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
          <Icon name="mic" size={Math.max(12, Math.round(size * 0.46))} color="#FFFFFF" />
        </View>
      </Animated.View>
    </View>
  );
}

/** Header "Speak" pill featuring the animated BoloMiniOrb. */
export function SpeakPill({ onPress, label = 'Speak' }: { onPress: () => void; label?: string }) {
  return (
    <Press onPress={onPress} scale={0.95}
      style={{ flexDirection: 'row', gap: 7, alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.10)', borderWidth: 1, borderColor: 'rgba(94,234,212,0.38)', paddingLeft: 6, paddingRight: 13, height: 38, borderRadius: 19 }}>
      <BoloMiniOrb size={24} />
      <Txt v="small" color="#fff" style={{ fontWeight: '800' }}>{label}</Txt>
    </Press>
  );
}

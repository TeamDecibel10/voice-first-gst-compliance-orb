import 'react-native-gesture-handler';
import React, { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppConfigProvider } from '@/config/AppConfig';
import { AuthProvider, useAuth } from '@/store/Auth';
import { DataProvider, useData } from '@/store/Data';
import { MobileFrame } from '@/components/MobileFrame';
import { colors } from '@/theme';

const PUBLIC = ['', 'index', 'auth', 'handshake'];

function Guard() {
  const { mode, ready } = useAuth();
  const { needsOnboarding, ready: dataReady } = useData();
  const segments = useSegments();
  const router = useRouter();
  const first = (segments[0] as string) ?? '';
  const openedVoice = useRef(false);

  useEffect(() => {
    if (mode === 'none') openedVoice.current = false;
  }, [mode]);

  useEffect(() => {
    if (!ready) return;
    if (mode === 'none' && !PUBLIC.includes(first) && first !== 'onboard-store') router.replace('/');
    else if (mode === 'user' && dataReady && needsOnboarding && first !== 'onboard-store') router.replace('/onboard-store');
    else if (mode !== 'none' && (first === '' || first === 'index' || first === 'auth') && (mode === 'demo' || (dataReady && !needsOnboarding))) {
      // Mount the store home first so Bolo opens as a blurred transparent overlay right above it.
      router.replace('/(tabs)/home');
      if (!openedVoice.current) {
        openedVoice.current = true;
        setTimeout(() => router.push('/voice'), 120);
      }
    }
  }, [mode, ready, dataReady, needsOnboarding, first]);
  return null;
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <AppConfigProvider>
          <AuthProvider>
            <DataProvider>
              <MobileFrame>
                <StatusBar style="light" />
                <Guard />
                <Stack
                  screenOptions={{
                    headerShown: false,
                    animation: 'default',
                    gestureEnabled: true,
                    contentStyle: { backgroundColor: colors.bg },
                  }}>
                  <Stack.Screen name="index" options={{ animation: 'none' }} />
                  <Stack.Screen name="(tabs)" options={{ animation: 'none', gestureEnabled: false }} />
                  <Stack.Screen name="voice" options={{ presentation: 'transparentModal', animation: 'none', gestureEnabled: false, contentStyle: { backgroundColor: 'transparent' } }} />
                  <Stack.Screen name="txn/new" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                  <Stack.Screen name="item/form" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
                </Stack>
              </MobileFrame>
            </DataProvider>
          </AuthProvider>
        </AppConfigProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

import React from 'react';
import { Platform, View, useWindowDimensions } from 'react-native';
import { FRAME_WIDTH } from '@/theme';

/** On web, always render the app inside a centered phone-sized viewport, whatever the browser size. */
export function MobileFrame({ children }: { children: React.ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web') return <>{children}</>;
  const wide = width > FRAME_WIDTH + 40;
  const h = wide ? Math.min(height - 32, 900) : height;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: wide ? '#E4E6EC' : '#fff', height: '100%' as any }}>
      <View
        // @ts-ignore web-only style
        style={{ width: Math.min(width, FRAME_WIDTH), height: h, overflow: 'hidden', backgroundColor: '#fff', borderRadius: wide ? 32 : 0, borderWidth: wide ? 1 : 0, borderColor: '#D5D8DF', boxShadow: wide ? '0 24px 70px rgba(20,24,40,0.22)' : undefined, position: 'relative', transform: 'translateZ(0)' }}>
        {children}
      </View>
    </View>
  );
}

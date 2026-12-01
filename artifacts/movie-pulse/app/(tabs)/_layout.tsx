import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Feather } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { isLiquidGlassAvailable } from 'expo-glass-effect';
import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { SymbolView } from 'expo-symbols';
import type { SFSymbol } from 'expo-symbols';

const TABS: { name: string; title: string; feather: React.ComponentProps<typeof Feather>['name']; sf: SFSymbol; sfOn: SFSymbol }[] = [
  { name: 'index', title: 'Pulse', feather: 'activity', sf: 'waveform.path.ecg', sfOn: 'waveform.path.ecg' },
  { name: 'watchlist', title: 'Watchlist', feather: 'eye', sf: 'eye', sfOn: 'eye.fill' },
  { name: 'monitor', title: 'Monitor', feather: 'radio', sf: 'dot.radiowaves.left.and.right', sfOn: 'dot.radiowaves.left.and.right' },
  { name: 'keywords', title: 'Keywords', feather: 'hash', sf: 'number', sfOn: 'number' },
  { name: 'settings', title: 'Settings', feather: 'sliders', sf: 'slider.horizontal.3', sfOn: 'slider.horizontal.3' },
];

function NativeTabLayout() {
  return (
    <NativeTabs>
      {TABS.map((t) => (
        <NativeTabs.Trigger key={t.name} name={t.name}>
          <NativeTabs.Trigger.Icon sf={{ default: t.sf, selected: t.sfOn }} />
          <NativeTabs.Trigger.Label>{t.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const c = useColors();
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.primary,
        tabBarInactiveTintColor: c.mutedForeground,
        tabBarLabelStyle: { fontFamily: 'Inter_500Medium', fontSize: 11 },
        sceneStyle: { backgroundColor: c.background },
        tabBarStyle: {
          position: 'absolute',
          backgroundColor: isIOS ? 'transparent' : c.background,
          borderTopWidth: 1,
          borderTopColor: c.border,
          elevation: 0,
          ...(isWeb ? { height: 84 } : {}),
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={90} tint="dark" style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} />
          ),
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color }) =>
              isIOS ? <SymbolView name={t.sf} tintColor={color as string} size={22} /> : <Feather name={t.feather} size={21} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}

export default function TabLayout() {
  if (isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout />;
}

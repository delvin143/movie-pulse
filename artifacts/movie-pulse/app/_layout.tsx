import React, { useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Platform } from 'react-native';
import { Stack, router } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PulseProvider } from '@/context/PulseContext';
import { useColors } from '@/hooks/useColors';
import { reconcileMonitoring } from '@/services/background';

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function useNotificationDeepLinks() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let sub: { remove: () => void } | null = null;
    let cancelled = false;
    const open = (data: unknown) => {
      const id = (data as { movieId?: unknown } | null)?.movieId;
      router.push((typeof id === 'string' ? `/movie/${encodeURIComponent(id)}` : '/notifications') as never);
    };
    import('expo-notifications')
      .then((n) => {
        if (cancelled) return;
        sub = n.addNotificationResponseReceivedListener((r) => open(r.notification.request.content.data));
        const last = n.getLastNotificationResponse?.();
        if (last) open(last.notification.request.content.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, []);
}

function RootLayoutNav() {
  const c = useColors();
  useNotificationDeepLinks();
  return (
    <Stack
      screenOptions={{
        headerBackTitle: 'Back',
        headerStyle: { backgroundColor: c.background },
        headerTintColor: c.primary,
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold', color: c.foreground },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: c.background },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="import" options={{ title: 'Import trends', presentation: 'modal' }} />
      <Stack.Screen name="movie/[id]" options={{ title: 'Search detail' }} />
      <Stack.Screen name="history" options={{ title: 'History' }} />
      <Stack.Screen name="guide" options={{ title: 'Setup guide' }} />
      <Stack.Screen name="methodology" options={{ title: 'Methodology' }} />
      <Stack.Screen name="notifications" options={{ title: 'Alerts' }} />
      <Stack.Screen name="overview" options={{ title: 'Across regions' }} />
    </Stack>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  useEffect(() => {
    reconcileMonitoring().catch(() => {
      // Scheduling failures are exposed through the persistent Monitor status.
      // Never start a replacement JS timer or pretend a worker exists.
    });
  }, []);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <PulseProvider>
            <GestureHandlerRootView style={{ flex: 1 }}>
              <KeyboardProvider>
                <StatusBar style="light" />
                <RootLayoutNav />
              </KeyboardProvider>
            </GestureHandlerRootView>
          </PulseProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

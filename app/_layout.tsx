import 'react-native-gesture-handler';
import '../src/lib/location-polyfill';
import React, { useEffect } from 'react';
import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppState, Platform } from 'react-native';
import { focusManager, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import NetInfo from '@react-native-community/netinfo';
import { supabase } from '@daloa/api';
import { DriverAuthProvider } from '../src/context/DriverAuthContext';
import { colors, ThemeProvider, AlertHost } from '@daloa/ui';
import { useFonts } from 'expo-font';
// Import graisse par graisse : passer par l'index du paquet embarquerait toutes les polices.
import { Figtree_400Regular } from '@expo-google-fonts/figtree/400Regular';
import { Figtree_500Medium } from '@expo-google-fonts/figtree/500Medium';
import { Figtree_600SemiBold } from '@expo-google-fonts/figtree/600SemiBold';
import { Figtree_700Bold } from '@expo-google-fonts/figtree/700Bold';

import { useDeliveryPushNotifications } from '../src/hooks/useDeliveryPushNotifications';
import { AppGate } from '../src/components/system/AppGate';
import type { ErrorBoundaryProps } from 'expo-router';
import { CrashScreen } from '../src/components/system/CrashScreen';
import { StatusPill } from '../src/components/system/StatusPill';

/** Si un écran plante, Expo Router affiche ceci au lieu d'un écran blanc. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  console.error('[ErrorBoundary]', error);
  return <CrashScreen onRetry={retry} />;
}

function onAppStateChange(status: any) {
  if (Platform.OS !== 'web') {
    focusManager.setFocused(status === 'active');
  }
  if (status === 'active') {
    supabase.auth.startAutoRefresh();
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.expires_at && session.expires_at * 1000 < Date.now() + 60000) {
        supabase.auth.refreshSession().catch(() => undefined);
      }
    }).catch(() => undefined);
  } else {
    supabase.auth.stopAutoRefresh();
  }
}

function DeliveryPushRegistrar() {
  useDeliveryPushNotifications();
  return null;
}

SplashScreen.preventAutoHideAsync().catch(() => undefined);

// React Query suit le vrai réseau : requêtes en pause hors ligne, relancées au retour de la connexion.
if (Platform.OS !== 'web') {
  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }),
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 1000 * 30,
    },
  },
});

export default function DeliveryRootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', onAppStateChange);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      SplashScreen.hideAsync().catch(() => undefined);
    }, 3000);
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => undefined);
      clearTimeout(timer);
    }
    return () => clearTimeout(timer);
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ThemeProvider app="delivery">
        <QueryClientProvider client={queryClient}>
          <DriverAuthProvider>
            <DeliveryPushRegistrar />
            <StatusBar style="dark" backgroundColor={colors.neutrals.surface} />
            <AlertHost />
            <AppGate>
              <Stack
                initialRouteName="(tabs)"
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.neutrals.background },
                  animation: 'slide_from_right',
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="run/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="training" options={{ headerShown: false }} />
                <Stack.Screen name="directory/index" options={{ headerShown: false }} />
                <Stack.Screen name="directory/[id]" options={{ headerShown: false }} />
                <Stack.Screen name="verification/index" options={{ headerShown: false }} />
                <Stack.Screen name="admin/index" options={{ headerShown: false }} />
                <Stack.Screen name="affiliations/index" options={{ headerShown: false }} />
                <Stack.Screen name="payout-setup/index" options={{ headerShown: false }} />
                <Stack.Screen name="profile/edit" options={{ headerShown: false }} />
                <Stack.Screen name="settings/delete-account" options={{ headerShown: false }} />
                <Stack.Screen name="auth/login" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="auth/register" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="auth/reset-password" options={{ presentation: 'modal', headerShown: false }} />
                <Stack.Screen name="banned" options={{ headerShown: false }} />
                <Stack.Screen name="legal/terms" options={{ headerShown: false }} />
                <Stack.Screen name="legal/privacy" options={{ headerShown: false }} />
                <Stack.Screen name="legal/help" options={{ headerShown: false }} />
                <Stack.Screen name="+not-found" options={{ headerShown: false }} />
              </Stack>
            </AppGate>
            {/* Pastille réseau / nouvelle version, au-dessus de tous les écrans */}
            <StatusPill />
          </DriverAuthProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getUser, isTokenExpired, clearSession } from '@/lib/storage';
import { useAuthStore } from '@/store/authStore';
import type { AuthUser } from '@/store/authStore';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const { setUser, setLoading } = useAuthStore();

  // Hydrate auth state from SecureStore on app launch.
  // Also proactively checks for expired tokens (e.g. student 1-hour tokens)
  // so the user is redirected to login cleanly rather than getting a 401
  // mid-session on their first data request.
  useEffect(() => {
    async function hydrateSession() {
      try {
        const storedUser = await getUser();

        if (!storedUser) {
          // No stored session — go straight to login
          setLoading(false);
          return;
        }

        const expired = await isTokenExpired();
        if (expired) {
          // Token has expired (only written for student 1h tokens).
          // Clear everything and let index.tsx redirect to login.
          await clearSession();
          setLoading(false);
          return;
        }

        // Valid session — rehydrate Zustand store
        setUser(storedUser as AuthUser);
      } catch {
        // If SecureStore read fails for any reason, fall back to logged-out state
        setLoading(false);
      }
    }

    hydrateSession();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(staff)" />
        <Stack.Screen name="(student)" />
      </Stack>
    </SafeAreaProvider>
  );
}

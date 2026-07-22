import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { api } from '@/lib/api';
import { getSchoolName, getCachedProfile, setCachedProfile } from '@/lib/storage';
import { logout } from '@/lib/auth';
import { useAuthStore } from '@/store/authStore';

const LIGHT = {
  bg: '#f8fafc',
  card: 'rgba(0,0,0,0.03)',
  border: '#e2e8f0',
  text: '#1e293b',
  textMuted: 'rgba(0,0,0,0.5)',
  primary: '#0066cc',
  danger: '#ef4444',
  chipBg: '#dcfce7',
  chipText: '#166534',
  avatarBg: '#0066cc',
};

const DARK = {
  bg: '#0a0a0a',
  card: 'rgba(255,255,255,0.08)',
  border: 'rgba(255,255,255,0.12)',
  text: '#ffffff',
  textMuted: 'rgba(255,255,255,0.5)',
  primary: '#0066cc',
  danger: '#ef4444',
  chipBg: 'rgba(22,101,52,0.5)',
  chipText: '#4ade80',
  avatarBg: '#0066cc',
};

export default function StudentProfileScreen() {
  const isDark = useColorScheme() === 'dark';
  const c = isDark ? DARK : LIGHT;
  const { clearUser } = useAuthStore();

  const [profile, setProfile] = useState<any>(null);
  const [schoolName, setSchoolName] = useState<string>('N/A');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    loadCacheThenFetch();
  }, []);

  async function loadCacheThenFetch() {
    // Show cached data immediately if available
    const [cached, savedSchool] = await Promise.all([
      getCachedProfile('student'),
      getSchoolName(),
    ]);
    if (cached) {
      setProfile(cached);
      if (savedSchool) setSchoolName(savedSchool);
      setLoading(false);
    }
    // Then fetch fresh in the background (or foreground if no cache)
    await fetchProfile(cached !== null);
  }

  async function fetchProfile(hasCache = false) {
    if (!hasCache) setLoading(true);
    setError(null);
    setIsOffline(false);
    try {
      const [profRes, savedSchool] = await Promise.all([
        api.get('/api/profile'),
        getSchoolName(),
      ]);
      setProfile(profRes.data);
      await setCachedProfile('student', profRes.data);
      if (savedSchool) setSchoolName(savedSchool);
    } catch (e: any) {
      if (hasCache) {
        // Show stale data with an offline banner instead of an error
        setIsOffline(true);
      } else {
        setError(e.message || 'Failed to load profile');
      }
    } finally {
      if (!hasCache) setLoading(false);
    }
  }

  const handleSignOut = async () => {
    await logout();
    clearUser();
    router.replace('/(auth)/login');
  };

  if (loading) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
        <View style={s.center}>
          <ActivityIndicator color={c.primary} />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
        <View style={s.center}>
          <Text style={[s.errorText, { color: c.text }]}>Failed to load profile</Text>
          <Pressable style={[s.retryBtn, { backgroundColor: c.primary }]} onPress={() => fetchProfile(false)}>
            <Text style={s.retryText}>Retry</Text>
          </Pressable>
          <Pressable style={[s.retryBtn, { backgroundColor: 'transparent', marginTop: 12, borderWidth: 1, borderColor: c.border }]} onPress={handleSignOut}>
            <Text style={[s.retryText, { color: c.text }]}>Sign out</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const name = profile.name || 'Student';
  const initials = name
    .split(' ')
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView style={[s.flex, { backgroundColor: c.bg }]}>
      {isOffline && (
        <View style={[s.offlineBanner, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[s.offlineText, { color: c.textMuted }]}>⚡ Offline — showing cached data</Text>
          <Pressable onPress={() => fetchProfile(true)}>
            <Text style={[s.offlineRetry, { color: c.primary }]}>Retry</Text>
          </Pressable>
        </View>
      )}
      <ScrollView contentContainerStyle={s.content}>
        {/* Header */}
        <View style={s.header}>
          <View style={[s.avatar, { backgroundColor: c.avatarBg }]}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>
          <Text style={[s.name, { color: c.text }]}>{name}</Text>
          <View style={[s.chip, { backgroundColor: c.chipBg }]}>
            <Text style={[s.chipText, { color: c.chipText }]}>Student</Text>
          </View>
        </View>

        {/* Info Card */}
        <View style={[s.card, { backgroundColor: c.card, borderColor: c.border }]}>
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>STUDENT CODE</Text>
            <Text style={[s.value, { color: c.text }]}>{profile.student_code || 'N/A'}</Text>
          </View>
          <View style={[s.divider, { backgroundColor: c.border }]} />
          
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>CLASS</Text>
            <Text style={[s.value, { color: c.text }]}>{profile.class_name || 'N/A'}</Text>
          </View>
          
          {profile.optional_subject ? (
            <>
              <View style={[s.divider, { backgroundColor: c.border }]} />
              <View style={s.row}>
                <Text style={[s.label, { color: c.textMuted }]}>OPTIONAL SUBJECT</Text>
                <Text style={[s.value, { color: c.text }]}>{profile.optional_subject}</Text>
              </View>
            </>
          ) : null}

          <View style={[s.divider, { backgroundColor: c.border }]} />
          <View style={s.row}>
            <Text style={[s.label, { color: c.textMuted }]}>SCHOOL</Text>
            <Text style={[s.value, { color: c.text }]}>{schoolName}</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={s.actions}>
          <Pressable style={[s.signOutBtn, { borderColor: c.border }]} onPress={handleSignOut}>
            <Text style={[s.signOutText, { color: c.text }]}>Sign out</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: 20 },
  header: { alignItems: 'center', marginTop: 20, marginBottom: 30 },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: { color: '#ffffff', fontSize: 32, fontWeight: '700' },
  name: { fontSize: 24, fontWeight: '700', marginBottom: 12 },
  chip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  chipText: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  card: { borderRadius: 12, borderWidth: 1, padding: 16 },
  row: { paddingVertical: 8 },
  label: { fontSize: 11, fontWeight: '700', marginBottom: 4 },
  value: { fontSize: 15, fontWeight: '500' },
  divider: { height: 1, marginVertical: 8 },
  actions: { marginTop: 30 },
  signOutBtn: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  signOutText: { fontSize: 16, fontWeight: '600' },
  errorText: { fontSize: 16, marginBottom: 16 },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 8 },
  retryText: { color: '#ffffff', fontWeight: '600' },
  offlineBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  offlineText: { fontSize: 13 },
  offlineRetry: { fontSize: 13, fontWeight: '600' },
});
